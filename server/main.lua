-- Running shows and everything a client may ask for.
-- A show is sent once, together with its start on the server clock. After that there is no traffic for it.
Runs = {}

local LEAD = 3000         -- ms between "start" and the first cue: time for the message to arrive and for the first rockets to climb
local BYTES = 250000      -- bytes per second and player for messages that hold a whole show
local runs, lastId = {}, 0

-- clock ----------------------------------------------------------------------
local lastTimer, wrapped = 0, 0
--- The timer of the server in ms. A 32-bit timer starts again from below after some weeks, this does not. On Linux the timer
--- follows the clock of the machine, so it goes back when that is corrected: this is no new round.
function Now()
    local t = GetGameTimer()
    if t < lastTimer - 4000000000 then wrapped = wrapped + 4294967296 end
    lastTimer = t
    return t + wrapped
end

-- limits ---------------------------------------------------------------------
local buckets = {} -- src -> key -> { tokens, time }
--- Token bucket: "burst" at once, then "perSecond"
local function allow(src, key, burst, perSecond)
    local mine = buckets[src]
    if not mine then mine = {} buckets[src] = mine end
    local b, now = mine[key], Now()
    if not b then b = { burst, now } mine[key] = b end
    b[1] = math.min(burst, b[1] + math.max(0, now - b[2]) / 1000 * perSecond)
    b[2] = now
    if b[1] < 1 then return false end
    b[1] = b[1] - 1
    return true
end
Allow = allow

-- running shows --------------------------------------------------------------
local function send(target, run) TriggerLatentClientEvent('cdr_fireworks:run', target, BYTES, run.wire) end

local function info(run)
    return { id = run.id, name = run.wire.show.name, show = run.showId, place = run.placeId, start = run.wire.start, zero = run.wire.start + run.wire.show.zero, length = run.length, entry = run.entry }
end

-- A handler of these events may start or stop shows at once. So they are only fired when nobody walks through "runs".
local function tell(events) for _, e in ipairs(events) do TriggerEvent(e[1], e[2], e[3]) end end

--- Puts together what the clients get and sends it. zeroAt: the big moment on the clock of the server.
--- A run that is still waiting can be sent again: the clients replace it when rev is higher.
local function publish(run, zeroAt)
    local show, place = run.show, Store.Place(run.placeId)
    run.length, run.zeroDone = Show.Length(show), zeroAt < Now()
    run.wire = {
        id = run.id, rev = (run.wire and run.wire.rev or 0) + 1, points = run.points, start = math.floor(zeroAt - show.zero),
        countdown = run.countdown, near = run.near, prop = run.prop, place = place and place.name or nil,
        show = { name = show.name, zero = show.zero, cues = show.cues, message = (show.message:gsub('{year}', Schedule.YearAt(zeroAt, run.showId))) },
    }
    if run.targets then for _, src in ipairs(run.targets) do send(src, run) end else send(-1, run) end
end

local function waits(run) return Now() < run.wire.start - 1000 end

--- options: countdown (seconds), zeroAt (server clock, ms), near, showId, placeId, entry and target (schedule), targets (list of players), silent, prop
--- Returns the id of the run, or nil and an error key. A show of the schedule always gets its turn.
function Runs.Start(show, points, options)
    local o = options or {}
    if not o.silent and not o.entry and #Runs.List() >= Config.MaxRunning then return nil, 'too_many_running' end
    lastId = lastId + 1
    local run = {
        id = lastId, show = show, points = points, countdown = math.floor((tonumber(o.countdown) or 0) * 1000), near = o.near == true, prop = o.prop == true,
        showId = o.showId, placeId = o.placeId, entry = o.entry, target = o.target, silent = o.silent, targets = o.targets,
    }
    publish(run, o.zeroAt or Now() + math.max(run.countdown, show.zero + (o.lead or LEAD)))
    runs[run.id] = run
    if not o.silent then
        TriggerEvent('cdr_fireworks:onStart', info(run))
        Designer.Changed()
    end
    return run.id
end

--- A show or a place was saved (key = 'showId' or 'placeId'): what is still waiting for its start gets the new version
function Runs.Renew(key, id)
    for _, run in pairs(runs) do
        if run[key] == id and waits(run) then
            local place = Store.Place(run.placeId)
            run.show, run.points = Store.Show(run.showId) or run.show, place and place.points or run.points
            publish(run, run.wire.start + run.wire.show.zero)
        end
    end
    Designer.Changed()
end

--- The clock was corrected: the big moment of a run that is still waiting is moved
function Runs.Move(id, zeroAt)
    local run = runs[id]
    if run and waits(run) then publish(run, zeroAt) end
end

--- id = nil stops everything, except what the schedule has announced and not begun: nobody who types "stop" wants to lose New Year.
--- That is cancelled by its number. Returns how many were stopped and the list of what stays.
function Runs.Stop(id)
    local gone, stay, events = {}, {}, {}
    for key, run in pairs(runs) do
        if id and key == id or not id and not (run.entry and Now() < run.wire.start) then gone[#gone + 1] = run
        elseif not id then stay[#stay + 1] = info(run) end
    end
    table.sort(stay, function(a, b) return a.zero < b.zero end)
    for _, run in ipairs(gone) do
        runs[run.id] = nil
        TriggerClientEvent('cdr_fireworks:stop', -1, run.id)
        if run.entry then Schedule.Done(run.entry, run.target) end
        if not run.silent then events[#events + 1] = { 'cdr_fireworks:onEnd', info(run), true } end
    end
    if #gone > 0 then Designer.Changed() end
    tell(events)
    return #gone, stay
end

function Runs.Get(id) return runs[id] end
function Runs.Waits(id) return runs[id] ~= nil and waits(runs[id]) end

function Runs.List()
    local list = {}
    for _, run in pairs(runs) do if not run.silent then list[#list + 1] = info(run) end end
    table.sort(list, function(a, b) return a.id < b.id end)
    return list
end

--- Called twice per second by the schedule
function Runs.Tick()
    local now, events, over = Now(), {}, {}
    for _, run in pairs(runs) do
        local pos = now - run.wire.start
        if not run.silent and not run.zeroDone and pos >= run.wire.show.zero then
            run.zeroDone = true
            events[#events + 1] = { 'cdr_fireworks:onZero', info(run) }
        end
        if pos > run.length then over[#over + 1] = run end
    end
    for _, run in ipairs(over) do
        runs[run.id] = nil
        if run.entry then Schedule.Done(run.entry, run.target) end
        if not run.silent then events[#events + 1] = { 'cdr_fireworks:onEnd', info(run), false } end
    end
    if #over > 0 then Designer.Changed() end
    tell(events)
end

-- clients --------------------------------------------------------------------
RegisterNetEvent('cdr_fireworks:ping', function(sent)
    local src = source
    if type(sent) ~= 'number' or sent ~= sent or not allow(src, 'ping', 15, 1) then return end
    TriggerClientEvent('cdr_fireworks:pong', src, sent, Now())
end)

-- A player whose game is ready gets everything that is running or counting down. His own clock tells him where to begin.
RegisterNetEvent('cdr_fireworks:join', function()
    local src = source
    if not allow(src, 'join', 3, 0.1) then return end
    for _, run in pairs(runs) do if not run.targets then send(src, run) end end
end)

AddEventHandler('playerDropped', function()
    local src = source
    buckets[src] = nil
    Designer.Close(src)
    Rocket.Forget(src)
end)

-- the designer ---------------------------------------------------------------
Designer = {}
local open = {}      -- players who have the designer open
local pending = false

local function state()
    return {
        shows = Store.Summaries(), places = Store.Places(), schedule = Schedule.List(), running = Runs.List(),
        now = Now(), zone = Config.TimeZone, zoneOk = Schedule.zone == Config.TimeZone, time = Schedule.LocalTime(), seconds = os.time() % 60,
        limits = { cues = Config.MaxCues, perSecond = Config.MaxPerSecond, length = Config.MaxLength, effects = Config.MaxEffects, tracks = Show.TRACKS },
    }
end

--- Tells every open designer that a list has changed, at most four times per second
function Designer.Changed()
    if pending or not next(open) then return end
    pending = true
    SetTimeout(250, function()
        pending = false
        local s = state()
        for src in pairs(open) do if Bridge.IsAdmin(src) then TriggerLatentClientEvent('cdr_fireworks:state', src, BYTES, s) end end
    end)
end
function Designer.Close(src) open[src] = nil end

local actions = {}
function actions.open(src) open[src] = true return state() end
function actions.close(src) Designer.Close(src) return true end
function actions.load(_, d)
    local show = type(d.id) == 'string' and Store.Show(d.id)
    if not show then return nil, 'gone' end
    return show
end
function actions.saveShow(_, d)
    if d.id ~= nil and type(d.id) ~= 'string' then return nil, 'bad_show' end
    local show, err = Store.SaveShow(d.id, d.show, tonumber(d.rev))
    if show then Runs.Renew('showId', show.id) end
    return show, err
end
--- Is this show or place part of a plan that is going to play?
local function planned(key, id)
    for _, e in ipairs(Schedule.List()) do if e.next and e[key] == id then return true end end
    return false
end
function actions.deleteShow(_, d)
    if not Store.Included(d.id) and planned('show', d.id) then return nil, 'is_planned' end
    local ok, err = Store.DeleteShow(d.id)
    if ok then Runs.Renew('showId', d.id) end -- an included show is its original again
    return ok, err
end
function actions.savePlace(_, d)
    if d.id ~= nil and type(d.id) ~= 'string' then return nil, 'gone' end
    local place, err = Store.SavePlace(d.id, d.name, d.points)
    if place then Runs.Renew('placeId', place.id) end
    return place, err
end
function actions.deletePlace(_, d)
    local place = Store.Place(d.id)
    if place and not place.fixed and planned('place', d.id) then return nil, 'is_planned' end
    return Store.DeletePlace(d.id)
end
function actions.saveEntry(_, d)
    local entry, err = Store.SaveEntry(d.entry)
    if entry then Schedule.Forget(entry.id) end
    return entry, err
end
function actions.deleteEntry(_, d)
    local ok, err = Store.DeleteEntry(d.id)
    if ok then Schedule.Forget(d.id) end
    return ok, err
end
function actions.start(_, d)
    local show = type(d.show) == 'string' and Store.Show(d.show)
    if not show then return nil, 'no_show' end
    local points, err, place
    if d.points ~= nil then
        points, err = Show.CleanPoints(d.points)
        if not points then return nil, err end
    else
        place = type(d.place) == 'string' and Store.Place(d.place)
        if not place then return nil, 'no_place' end
        points = place.points
    end
    local countdown = Show.Num(d.countdown or 0, 0, 3600)
    if not countdown then return nil, 'bad_entry' end
    return Runs.Start(show, points, { countdown = countdown, near = d.near == true, showId = show.id, placeId = place and place.id })
end
function actions.stop(_, d)
    local id = math.tointeger(d.id)
    if d.id ~= nil and not id then return nil, 'gone' end
    local count, stay = Runs.Stop(id)
    if id and count == 0 then return nil, 'gone' end
    return { count = count, planned = stay }
end

local QUIET = { open = true, close = true, load = true } -- these change nothing

--- Used by the net event, by the console and by the tests
function Designer.Do(src, action, data)
    local fn = type(action) == 'string' and actions[action]
    if not fn then return nil, 'unknown' end
    local ok, result, err = pcall(fn, src, type(data) == 'table' and data or {})
    if not ok then return nil, 'failed' end
    if result and not QUIET[action] then
        Designer.Changed()
        local name = src ~= 0 and (GetPlayerName(tostring(src)) or '?'):gsub('[%c^]', '') -- no colours and no extra lines in the console
        Store.Log(('%s: %s'):format(name and ('%s (%s)'):format(name, src) or 'console', action))
    end
    return result, err
end

RegisterNetEvent('cdr_fireworks:request', function(id, action, data)
    local src = source
    if math.type(id) ~= 'integer' then return end
    if not allow(src, 'request', 12, 3) then
        if allow(src, 'refusal', 3, 0.5) then TriggerClientEvent('cdr_fireworks:reply', src, id, false, 'too_fast') end
        return
    end
    local result, err
    if Bridge.IsAdmin(src) then result, err = Designer.Do(src, action, data) else err = 'not_allowed' Designer.Close(src) end
    TriggerLatentClientEvent('cdr_fireworks:reply', src, BYTES, id, result or false, err)
end)

-- commands -------------------------------------------------------------------
local TEXTS -- in English, for the console
local function text(key, vars)
    TEXTS = TEXTS or json.decode(LoadResourceFile(GetCurrentResourceName(), 'locales/en.json') or '{}')
    vars = vars or { command = Config.Command }
    return ((TEXTS[tostring(key)] or tostring(key)):gsub('{(%w+)}', function(k) return vars[k] and tostring(vars[k]) end))
end

RegisterCommand(Config.Command, function(src, args)
    if src ~= 0 and not Bridge.IsAdmin(src) then return TriggerClientEvent('cdr_fireworks:notice', src, 'not_allowed') end
    local what = args[1]
    if not what and src ~= 0 then return TriggerClientEvent('cdr_fireworks:open', src) end
    local result, err
    if what == 'start' then
        result, err = Designer.Do(src, 'start', { show = args[2], place = args[3], countdown = tonumber(args[4]) or 0 })
    elseif what == 'stop' then
        local id = tonumber(args[2])
        if args[2] and not id then err = 'usage' else result, err = Designer.Do(src, 'stop', { id = id }) end
    elseif src == 0 then
        print(text('usage'))
        for _, s in ipairs(Store.Summaries()) do print(('  show   %-26s %s (%d s)'):format(s.id, s.name, s.length // 1000)) end
        for _, p in ipairs(Store.Places()) do print(('  place  %-26s %s'):format(p.id, p.name)) end
        for _, r in ipairs(Runs.List()) do print(('  running %-25d %s'):format(r.id, r.name)) end
        for _, e in ipairs(Schedule.List()) do print(('  %s %-23s %s at %s'):format(e.on and 'planned' or 'off    ', e.show, e.place, e.next or e.missing and ('- (%s is missing)'):format(e.missing) or '-')) end
        return
    else
        err = 'usage'
    end
    local key, vars = err, { command = (src ~= 0 and '/' or '') .. Config.Command }
    if result and what == 'start' then key = 'ok_started'
    elseif result then
        key = result.count > 0 and (#result.planned > 0 and 'ok_planned_stay' or 'ok_stopped') or #result.planned > 0 and 'ok_only_planned' or 'ok_nothing'
        local names = {}
        for i, r in ipairs(result.planned) do names[i] = ('%s (%d)'):format(r.name, r.id) end
        vars.n, vars.list, vars.id = #names, table.concat(names, ', '), names[1] and result.planned[1].id
        if src ~= 0 then TriggerClientEvent('cdr_fireworks:stop', src, 'alone') end -- his own try-out
    end
    if src == 0 then Store.Log(text(key, vars) .. (what == 'start' and result and (' (%s)'):format(result) or ''))
    else TriggerClientEvent('cdr_fireworks:notice', src, key, vars) end
end, false)
