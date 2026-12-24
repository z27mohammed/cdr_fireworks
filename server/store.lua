-- Saved shows, places and the schedule. They live in the key-value store of the server, so they survive
-- an update that replaces the folder, and no database is needed.
Store = {}

local EVERY = { once = true, day = true, week = true, year = true }

local included, saved = {}, {} -- shows: id -> show
local places, schedule = {}, {}

local function log(text) print('[cdr_fireworks] ' .. text) end
Store.Log = log

local function readJson(text)
    local ok, value = pcall(json.decode, text or '')
    return ok and type(value) == 'table' and value or nil
end

--- 'New Year 2027!' -> 'new_year_2027'. Names without Latin letters get a number.
local function newId(name, taken)
    local base = name:lower():gsub('[^%w]+', '_'):gsub('^_+', ''):sub(1, 24):gsub('_+$', '')
    if base == '' then base = 'show' end
    local id, n = base, 1
    while taken[id] do n = n + 1 id = base .. '_' .. n end
    return id
end
local function goodId(id) return type(id) == 'string' and #id <= 32 and id:match('^[%w_]+$') ~= nil end

local function count(t) local n = 0 for _ in pairs(t) do n = n + 1 end return n end

--- The names of the included shows follow the language of the server
local function texts()
    local lang = Config.Locale == 'auto' and GetConvar('ox:locale', 'en') or Config.Locale
    return readJson(LoadResourceFile(GetCurrentResourceName(), ('locales/%s.json'):format(lang))) or {}
end

function Store.Load()
    local words = texts()
    for id, raw in pairs(readJson(LoadResourceFile(GetCurrentResourceName(), 'shows.json')) or {}) do
        local show, err = Show.Clean(raw)
        if show then
            show.id, show.rev, show.order = id, 0, raw.order
            show.name, show.message = words['show_' .. id] or show.name, words['message_' .. id] or show.message
            included[id] = show
        else log(('shows.json: "%s" is left out (%s)'):format(id, err)) end
    end
    for _, id in ipairs(readJson(GetResourceKvpString('shows')) or {}) do
        local raw = readJson(GetResourceKvpString('show:' .. id))
        local show, err = Show.Clean(raw)
        if show then show.id, show.rev = id, tonumber(raw.rev) or 1 saved[id] = show
        else log(('saved show "%s" does not fit the limits in config.lua and is left out (%s)'):format(id, err)) end
    end
    for _, p in ipairs(Config.Places) do
        local points = Show.CleanPoints(p.points)
        if goodId(p.id) and points then places[p.id] = { id = p.id, name = tostring(p.name or p.id), points = points, fixed = true }
        else log(('config.lua: place "%s" is left out, it needs an id and 1 to 8 points'):format(tostring(p.id))) end
    end
    for _, p in ipairs(readJson(GetResourceKvpString('places')) or {}) do
        local points = Show.CleanPoints(p.points)
        if goodId(p.id) and points then places[p.id] = { id = p.id, name = p.name, points = points } end
    end
    for _, e in ipairs(readJson(GetResourceKvpString('schedule')) or {}) do
        if goodId(e.id) and When.Parse(e.at) and type(e.show) == 'string' and type(e.place) == 'string' then
            e.on, e.every, e.countdown = e.on == true, EVERY[e.every] and e.every or 'once', tonumber(e.countdown) or 0
            schedule[e.id] = e
        end
    end
end

-- shows ----------------------------------------------------------------------
function Store.Show(id) return saved[id] or included[id] end
function Store.Included(id) return included[id] ~= nil end

local function writeShows()
    local ids = {}
    for id in pairs(saved) do ids[#ids + 1] = id end
    table.sort(ids)
    SetResourceKvp('shows', json.encode(ids))
end

--- id = nil makes a new show. rev is the version the editor started from.
function Store.SaveShow(id, raw, rev)
    local show, err = Show.Clean(raw)
    if not show then return nil, err end
    local old = id and Store.Show(id)
    if id and not old then return nil, 'gone' end
    if old and rev and rev ~= old.rev then return nil, 'changed_meanwhile' end
    if not saved[id or 0] and count(saved) >= Config.MaxSaved then return nil, 'too_many_saved' end
    if not id then
        local taken = {}
        for k in pairs(saved) do taken[k] = true end
        for k in pairs(included) do taken[k] = true end
        id = newId(show.name, taken)
    end
    show.id, show.rev = id, (old and old.rev or 0) + 1
    saved[id] = show
    SetResourceKvp('show:' .. id, json.encode(show))
    writeShows()
    return show
end

--- An included show that was changed goes back to its original.
function Store.DeleteShow(id)
    if not saved[id] then return nil, included[id] and 'is_included' or 'gone' end
    saved[id] = nil
    DeleteResourceKvp('show:' .. id)
    writeShows()
    return true
end

--- What the list needs, without the cues
function Store.Summaries()
    local list = {}
    local function add(id, show)
        local used, tracks = {}, 0
        for _, c in ipairs(show.cues) do
            local key = c[3] .. c[4]
            used[key] = used[key] or { c[3], c[4], 0 }
            used[key][3] = used[key][3] + 1
            tracks = math.max(tracks, c[2])
        end
        local top = {}
        for _, u in pairs(used) do top[#top + 1] = u end
        table.sort(top, function(a, b) if a[3] ~= b[3] then return a[3] > b[3] end return a[1] .. a[2] < b[1] .. b[2] end)
        list[#list + 1] = {
            id = id, name = show.name, rev = show.rev, zero = show.zero, count = #show.cues, tracks = tracks, length = Show.Length(show),
            included = included[id] ~= nil, changed = included[id] ~= nil and saved[id] ~= nil, top = { top[1], top[2], top[3] },
            order = included[id] and included[id].order or 99,
        }
    end
    for id, show in pairs(included) do add(id, saved[id] or show) end
    for id, show in pairs(saved) do if not included[id] then add(id, show) end end
    table.sort(list, function(a, b) if a.order ~= b.order then return a.order < b.order end return a.name:lower() .. a.id < b.name:lower() .. b.id end)
    return list
end

-- places ---------------------------------------------------------------------
function Store.Place(id) return places[id] end

local function writePlaces()
    local list = {}
    for _, p in pairs(places) do if not p.fixed then list[#list + 1] = p end end
    table.sort(list, function(a, b) return a.id < b.id end)
    SetResourceKvp('places', json.encode(list))
end

function Store.SavePlace(id, name, rawPoints)
    name = Show.Text(name, 40)
    if not name or name == '' then return nil, 'bad_name' end
    local points, err = Show.CleanPoints(rawPoints)
    if not points then return nil, err end
    if id and not places[id] then return nil, 'gone' end
    if id and places[id].fixed then return nil, 'is_included' end
    if not id then
        if count(places) - #Config.Places >= Config.MaxSaved then return nil, 'too_many_saved' end
        id = newId(name, places)
    end
    places[id] = { id = id, name = name, points = points }
    writePlaces()
    return places[id]
end

function Store.DeletePlace(id)
    if not places[id] then return nil, 'gone' end
    if places[id].fixed then return nil, 'is_included' end
    places[id] = nil
    writePlaces()
    return true
end

function Store.Places()
    local list = {}
    for _, p in pairs(places) do list[#list + 1] = p end
    table.sort(list, function(a, b) if (a.fixed or false) ~= (b.fixed or false) then return a.fixed or false end return a.name:lower() .. a.id < b.name:lower() .. b.id end)
    return list
end

-- schedule -------------------------------------------------------------------
--- entry = { id, on, at, every, show, place, countdown }. "at" is the moment the countdown ends.
function Store.Schedule()
    local list = {}
    for _, e in pairs(schedule) do list[#list + 1] = e end
    if not schedule.new_year then
        local c = Config.NewYear
        list[#list + 1] = { id = 'new_year', on = c.enabled, at = '2025-01-01 00:00', every = 'year', show = c.show, place = c.place, countdown = c.countdown }
    end
    table.sort(list, function(a, b) if (a.id == 'new_year') ~= (b.id == 'new_year') then return a.id == 'new_year' end return a.at .. a.id < b.at .. b.id end)
    return list
end

function Store.SaveEntry(raw)
    if type(raw) ~= 'table' then return nil, 'bad_entry' end
    local id = raw.id
    if id ~= nil and id ~= 'new_year' and not (goodId(id) and schedule[id]) then return nil, 'gone' end
    local at, every = raw.at, raw.every
    if id == 'new_year' then at, every = '2025-01-01 00:00', 'year' end
    if not When.Parse(at) then return nil, 'bad_date' end
    if not EVERY[every] then return nil, 'bad_entry' end
    local on = raw.on == true -- switching off works for every plan, also when its show or its place is gone
    if type(raw.show) ~= 'string' or #raw.show > 64 or on and not Store.Show(raw.show) then return nil, 'no_show' end
    if type(raw.place) ~= 'string' or #raw.place > 64 or on and not places[raw.place] then return nil, 'no_place' end
    local countdown = Show.Num(raw.countdown, 0, 3600)
    if not countdown then return nil, 'bad_entry' end
    if not id then
        if count(schedule) >= Config.MaxSaved then return nil, 'too_many_saved' end
        id = newId('entry', schedule)
    end
    local entry = { id = id, on = on, at = at, every = every, show = raw.show, place = raw.place, countdown = math.floor(countdown) }
    schedule[id] = entry
    Store.WriteSchedule()
    return entry
end

function Store.WriteSchedule()
    local list = {}
    for _, e in pairs(schedule) do list[#list + 1] = e end
    table.sort(list, function(a, b) return a.id < b.id end)
    SetResourceKvp('schedule', json.encode(list))
end

function Store.DeleteEntry(id)
    if not schedule[id] then return nil, 'gone' end
    schedule[id] = nil
    Store.WriteSchedule()
    return true
end
