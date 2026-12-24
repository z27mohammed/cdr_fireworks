-- For other scripts, see README. Every function returns a value, or false and an error key.
-- (Not nil and an error key: a nil in first place takes the second value with it on the way to the other resource.)
local function answer(result, err)
    if result == nil then result = false end
    return result, err
end

--- place: id of a place, or a list of 1 to 8 points { x=, y=, z= }
--- options: { countdown = seconds, near = true } near: the countdown is only shown to players close to the place
exports('StartShow', function(showId, place, options)
    options = type(options) == 'table' and options or {}
    local byId = type(place) ~= 'table'
    local points
    if not byId then -- vectors are welcome too
        points = {}
        for i, p in ipairs(place) do points[i] = { x = p.x, y = p.y, z = p.z } end
    end
    return answer(Designer.Do(0, 'start', { show = showId, place = byId and place or nil, points = points, countdown = options.countdown, near = options.near }))
end)

--- id from StartShow, or nothing for all shows. Returns how many were stopped, and how many planned shows are still waiting:
--- without an id those that have not begun stay.
exports('StopShow', function(id)
    local result, err = Designer.Do(0, 'stop', { id = id })
    if not result then return false, err end
    return result.count, #result.planned
end)

exports('GetRunning', function() return Runs.List() end)
exports('GetShows', function() return Store.Summaries() end)
exports('GetPlaces', function() return Store.Places() end)

--- Saves a show, for example one that a script has put together. id = nil makes a new one. Returns its id.
exports('SaveShow', function(show, id)
    local saved, err = Designer.Do(0, 'saveShow', { id = id, show = show })
    return answer(saved and saved.id, err)
end)
