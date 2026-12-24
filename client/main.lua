-- Plays the shows. The server sends a show once with its start on the server clock, the rest happens here.
Settings = { values = { detail = 'high', flashes = 'full', sound = 70, countdown = 'large' } }

local CHOICES = { detail = { high = true, low = true }, flashes = { full = true, soft = true, off = true }, countdown = { large = true, small = true, off = true } }

-- page -------------------------------------------------------------------------
local pageReady, waiting = false, {}
local screenId, screenStage -- the show whose countdown the page has

--- Sends a message to the page. Before the page has loaded, messages wait in line, except those that are only true now.
function Page(action, data)
    if data == nil then data = true end
    if pageReady then SendNUIMessage({ action = action, data = data })
    elseif action ~= 'count' and action ~= 'sound' then waiting[#waiting + 1] = { action, data } end
end

local function strings()
    local lang = Config.Locale == 'auto' and GetConvar('ox:locale', 'en') or Config.Locale
    local text = LoadResourceFile(GetCurrentResourceName(), ('locales/%s.json'):format(lang))
    if not text then lang = 'en' text = LoadResourceFile(GetCurrentResourceName(), 'locales/en.json') end
    return lang, json.decode(text)
end

RegisterNUICallback('ready', function(_, cb)
    local lang, text = strings()
    pageReady = true
    SendNUIMessage({ action = 'init', data = { lang = lang, strings = text, settings = Settings.values } })
    for _, m in ipairs(waiting) do SendNUIMessage({ action = m[1], data = m[2] }) end
    waiting, screenId, screenStage = {}, nil, nil -- the countdown is sent again, with the time that is left now
    cb(1)
end)

-- settings of this player --------------------------------------------------------
function Settings.Set(new)
    if type(new) ~= 'table' then return end
    local v = Settings.values
    for key, allowed in pairs(CHOICES) do if allowed[new[key]] then v[key] = new[key] end end
    local sound = tonumber(new.sound)
    if sound and sound >= 0 and sound <= 100 then v.sound = math.floor(sound) end
end

CreateThread(function()
    local ok, old = pcall(json.decode, GetResourceKvpString('settings') or '{}')
    if ok then Settings.Set(old) end
end)

RegisterNUICallback('settings', function(data, cb)
    Settings.Set(data)
    SetResourceKvp('settings', json.encode(Settings.values))
    cb(Settings.values)
end)

-- clock --------------------------------------------------------------------------
RegisterNetEvent('cdr_fireworks:pong', function(sent, server)
    Clock.Sample(sent, server, GetGameTimer())
end)

local runs, playing = {}, false

--- Five questions to the server, the best answer counts
local function measure()
    Clock.Begin()
    for _ = 1, 5 do
        TriggerServerEvent('cdr_fireworks:ping', GetGameTimer())
        Wait(250)
    end
    Wait(1000)
    local now, gently = Clock.Now(GetGameTimer()), false
    for _, run in pairs(runs) do gently = gently or now > run.start - 3000 end
    if Clock.Finish(gently) > 100 then screenStage = nil end -- the countdown on the screen is corrected too
end

CreateThread(function()
    while not NetworkIsSessionStarted() do Wait(200) end
    measure()
    while not Clock.ready do Wait(3000) measure() end
    TriggerServerEvent('cdr_fireworks:join')
    local idle = 0
    while true do
        Wait(30000)
        idle = idle + 1
        -- twice per minute while there is a show: the clock of the server may be corrected, and a game that was minimised is late.
        -- Every ten minutes without one: two timers drift apart
        if next(runs) or idle >= 20 then idle = 0 measure() end
    end
end)

-- shows --------------------------------------------------------------------------
local MUFFLE = { launch = 0.45, fountain = 0.35, candle = 0.6, fizzle = 0.6 }
local function sound(kind, distance, size, delay)
    local volume = Settings.values.sound / 100 * (MUFFLE[kind] or 1.0) * math.min(1.3, 0.6 + size * 0.3)
    if volume <= 0 or IsPauseMenuActive() then return end
    local near = 1 - distance / Config.SoundDistance
    Page('sound', { kind = kind, volume = volume * near * near, far = 1 - near, delay = delay + (Config.SoundTravels and distance / 0.343 or 0) })
end
local function fire(moment) World.Fire(moment, sound) end

local function close(run)
    local p = run.points[1]
    return #(GetEntityCoords(PlayerPedId()) - vector3(p.x, p.y, p.z)) < Config.ViewDistance
end

--- The countdown on the screen. There is one place for it: the show whose moment comes first gets it, and when two come together the
--- one with a message. The page shows the message by itself when the time is up, and finishes it before it takes the next countdown.
local function screen(now)
    local first
    for _, run in pairs(runs) do
        local left = run.start + run.show.zero - now
        if not run.passed and (run.countdown > 0 or run.show.message ~= '') and left > -1000 and left < math.max(run.countdown, 3000) and (not run.near or close(run)) then
            local rank = left - (run.show.message ~= '' and 1000 or 0)
            if not first or rank < first.rank then first = { run = run, left = left, rank = rank } end
        end
    end
    local id = first and first.run.id
    -- once more shortly before the end, in case the clock has been measured again since
    local stage = first and (first.left < 12000 and 2 or 1)
    if id == screenId and stage == screenStage then return end
    local before = screenId and runs[screenId]
    screenId, screenStage = id, stage
    if first then
        local run = first.run
        Page('count', { left = math.floor(first.left), total = run.countdown, name = run.show.name, place = run.place, message = run.show.message })
    elseif before and now < before.start + before.show.zero then Page('count', false) end -- he has walked away from a countdown for players nearby
end
local function screenOff() screenId, screenStage = nil, nil Page('count', false) end

local function finish(id, stopped)
    local run = runs[id]
    if not run then return end
    runs[id] = nil
    World.RemoveProp(run.box)
    if stopped and screenId == id then screenOff() end
    if type(id) == 'number' then TriggerEvent('cdr_fireworks:onEnd', { id = id, name = run.show.name }, stopped) end
end

-- A stop is a small message and can overtake the show it belongs to
local stopped, stoppedList = {}, {}
local function remember(id)
    stopped[id] = true
    stoppedList[#stoppedList + 1] = id
    if #stoppedList > 32 then stopped[table.remove(stoppedList, 1)] = nil end
end

local function loop()
    if playing then return end
    playing = true
    CreateThread(function()
        local loadedAny = false
        while next(runs) do
            local now, wait = Clock.Now(GetGameTimer()), 250
            local soon, over, zeros = false, {}, {}
            for id, run in pairs(runs) do
                if run.start - now < 15000 then
                    soon = true
                    if not run.loaded then run.loaded, loadedAny = true, true World.Load(run.show) end
                    local left = Player.Step(run, now, fire)
                    if left and left < wait then wait = left end
                end
                if not run.passed and now >= run.start + run.show.zero then
                    screen(now)
                    run.passed = true
                    if type(id) == 'number' and now - run.start - run.show.zero < 2000 then zeros[#zeros + 1] = { id = id, name = run.show.name } end
                end
                if Player.Over(run, now) then over[#over + 1] = id end
            end
            for _, z in ipairs(zeros) do TriggerEvent('cdr_fireworks:onZero', z) end
            for _, id in ipairs(over) do finish(id, false) end
            screen(now)
            if loadedAny and not soon then loadedAny = false World.Release() for _, r in pairs(runs) do r.loaded = nil end end
            Wait(math.max(0, math.floor(wait)))
        end
        World.Release()
        playing = false
        if next(runs) then loop() end
    end)
end

local function add(run)
    local old = runs[run.id]
    if stopped[run.id] or old and old.rev >= run.rev then return end
    runs[run.id] = Player.Load(run)
    if old then -- changed while it was waiting for its start
        if screenId == run.id then screenStage = nil end
        return
    end
    if run.prop then CreateThread(function()
        local box = close(run) and World.Prop(run.points[1])
        if runs[run.id] then run.box = box else World.RemoveProp(box) end
    end) end
    loop()
end

RegisterNetEvent('cdr_fireworks:run', function(run)
    CreateThread(function()
        while not Clock.ready do Wait(100) end
        add(run)
    end)
end)

RegisterNetEvent('cdr_fireworks:stop', function(id)
    if id == 'alone' then return StopAlone() end
    remember(id)
    finish(id, true)
end)

--- Plays a show for this player only, until it is over or he opens the designer again
function PlayAlone(show, points)
    finish('alone', true)
    add({ id = 'alone', rev = 1, show = show, points = points, start = Clock.Now(GetGameTimer()) + 3000, countdown = 0 })
end
function StopAlone()
    if not runs.alone then return end
    finish('alone', true)
    screenOff() -- its message goes too; the countdown of another show comes back by itself
end

RegisterNetEvent('cdr_fireworks:notice', function(key, vars) Page('notice', { key = key, vars = vars }) end)

--- What is playing or counting down right now: { { id, name, position (ms), zero (ms) }, ... }
exports('GetRunning', function()
    local list, now = {}, Clock.Now(GetGameTimer())
    for id, run in pairs(runs) do
        if type(id) == 'number' then list[#list + 1] = { id = id, name = run.show.name, position = math.floor(now - run.start), zero = run.show.zero } end
    end
    return list
end)

AddEventHandler('onResourceStop', function(name)
    if name ~= GetCurrentResourceName() then return end
    for _, run in pairs(runs) do World.RemoveProp(run.box) end
    World.Release()
end)
