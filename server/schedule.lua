-- Starts shows at a date and time. After a restart in the middle of a show it goes on at the right position.
Schedule = { zone = Config.TimeZone }

local done = {}     -- entry id -> the target (UTC) that is over or was stopped
local armed = {}    -- entry id -> id of its run
local warned = {}
local wallBase      -- UTC in ms minus Now()

--- UTC in ms. os.time only knows whole seconds, so wallBase is measured when a second begins.
local function wall() return wallBase and Now() + wallBase or os.time() * 1000 end

--- A hitch of the server in the moment when the second begins would spoil the result, then it is done again
local function measure()
    local before, now
    for _ = 1, 5 do
        local second = os.time()
        before = Now()
        while os.time() == second do before = Now() Wait(0) end
        now = Now()
        if now - before < 150 then break end
    end
    return os.time() * 1000 - now
end

function Schedule.LocalTime() return When.Local(Schedule.zone, os.time()) end

--- What {year} becomes: the year of the big moment (zeroAt on the clock of the server), where the last minute of a year counts as the
--- next one. The included New Year show speaks of the coming year in all of December, so it can be tried out before.
function Schedule.YearAt(zeroAt, showId)
    local at = When.Local(Schedule.zone, (wall() + zeroAt - Now() + 60000) // 1000)
    local year = math.tointeger(tonumber(at:sub(1, 4)))
    return tostring(showId == 'new_year' and at:sub(6, 7) == '12' and year + 1 or year)
end

function Schedule.Done(id, target)
    armed[id] = nil
    if not target or done[id] == target then return end
    done[id] = target
    SetResourceKvp('done', json.encode(done))
end

--- After a change the entry is looked at again. A run that is still waiting for its start is taken back.
function Schedule.Forget(id)
    warned[id] = nil
    if armed[id] and Runs.Get(armed[id]) then
        if not Runs.Waits(armed[id]) then return end -- already playing: it ends as planned
        Runs.Stop(armed[id])
    end
    done[id] = nil
    SetResourceKvp('done', json.encode(done))
end

--- Next target of an entry: UTC seconds or nil
local function nextOf(e, show, now)
    local after = (Show.Length(show) - show.zero) // 1000
    local t = When.Next(e, Schedule.zone, now, after)
    if t and done[e.id] and t <= done[e.id] then
        if e.every == 'once' then return nil end
        t = When.Next(e, Schedule.zone, done[e.id] + after + 1, after)
    end
    return t
end

function Schedule.List()
    local list, now = {}, os.time()
    for _, e in ipairs(Store.Schedule()) do
        local show, place = Store.Show(e.show), Store.Place(e.place)
        local t = e.on and show and place and nextOf(e, show, now)
        list[#list + 1] = {
            id = e.id, on = e.on, at = e.at, every = e.every, show = e.show, place = e.place, countdown = e.countdown,
            next = t and When.Local(Schedule.zone, t) or nil, inSeconds = t and t - now or nil,
            missing = not show and 'show' or not place and 'place' or nil,
        }
    end
    return list
end

local function warn(id, text)
    if warned[id] == text then return end
    warned[id] = text
    Store.Log(text)
end

local function consider(e, now)
    local show, place = Store.Show(e.show), Store.Place(e.place)
    if not show or not place then
        return warn(e.id, ('schedule "%s" cannot run: %s "%s" does not exist'):format(e.id, show and 'place' or 'show', show and e.place or e.show))
    end
    local t = nextOf(e, show, now)
    if not t or t - now > math.max(e.countdown, show.zero / 1000 + 8) then return end
    local id = Runs.Start(show, place.points, { countdown = e.countdown, zeroAt = t * 1000 - wall() + Now(), showId = show.id, placeId = place.id, entry = e.id, target = t })
    if Runs.Get(id) then armed[e.id] = id end -- a script may already have stopped it in onStart
    Store.Log(('schedule: "%s" at %s'):format(show.name, When.Local(Schedule.zone, t)))
end

function Schedule.Tick()
    local now = os.time()
    for _, e in ipairs(Store.Schedule()) do
        if e.on and not armed[e.id] then
            local ok, err = pcall(consider, e, now) -- an error in one plan must not stop the others
            if not ok then warn(e.id, ('schedule "%s" cannot run: %s'):format(e.id, err)) end
        end
    end
end

--- The clock of the machine may be corrected at any time, also in the last minutes before midnight
local function watchClock()
    while true do
        Wait(60000)
        local base = measure()
        if math.abs(base - wallBase) > 500 then
            Store.Log(('the clock of the server was corrected by %.1f s'):format((base - wallBase) / 1000))
            wallBase = base
            for _, id in pairs(armed) do
                local run = Runs.Get(id)
                if run then Runs.Move(id, run.target * 1000 - wallBase) end
            end
        end
    end
end

CreateThread(function()
    if not When.Offset(Schedule.zone, os.time()) then
        Store.Log(("Config.TimeZone \"%s\" is unknown, the clock of the server is used. A distance to UTC always works, for example '+02:00'"):format(tostring(Schedule.zone)))
        Schedule.zone = 'server'
    end
    Store.Load()
    for id, t in pairs(json.decode(GetResourceKvpString('done') or '{}') or {}) do done[id] = tonumber(t) end
    wallBase = measure()
    local zone = Schedule.zone == 'server' and 'clock of the server' or Schedule.zone
    Store.Log(('ready (%s), %d shows, it is %s (%s)'):format(Bridge.framework, #Store.Summaries(), Schedule.LocalTime(), zone))
    local first
    for _, e in ipairs(Schedule.List()) do if e.next and (not first or e.inSeconds < first.inSeconds) then first = e end end
    if first then
        Store.Log(('next show: "%s" at %s (%s)%s'):format(Store.Show(first.show).name, first.next, zone, Config.TimeZone == 'server' and '. If your players live by another clock, set Config.TimeZone' or ''))
    end
    CreateThread(watchClock)
    while true do
        for name, tick in pairs({ runs = Runs.Tick, schedule = Schedule.Tick }) do
            local ok, err = pcall(tick)
            if not ok then warn(name, ('error in %s: %s'):format(name, err)) end
        end
        Wait(500)
    end
end)
