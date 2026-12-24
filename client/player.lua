-- Turns a show into a list of moments and says which of them are due. No natives in here.
Player = {}

local TRAIL = 5 -- puffs on the way up

--- run = { id, show, points, start }. Adds the sorted list run.moments and the cursor run.at.
function Player.Load(run)
    local ax, ay = Show.Axis(run.points)
    local list = {}
    local function add(t, kind, cue, x, y, z) list[#list + 1] = { t = t, kind = kind, cue = cue, x = x + 0.0, y = y + 0.0, z = z + 0.0 } end
    for _, cue in ipairs(run.show.cues) do
        local from, to = Show.Where(run.points, ax, ay, cue)
        if Show.EFFECTS[cue[3]].kind == 'air' then
            local rise = Show.Rise(cue[5])
            add(cue[1] - rise, 'launch', cue, from.x, from.y, from.z)
            for i = 1, TRAIL do
                local f = i / (TRAIL + 1)
                local up = 1 - (1 - f) ^ 2 -- fast at first, slow near the top
                add(cue[1] - rise + rise * f, 'trail', cue, from.x + (to.x - from.x) * up, from.y + (to.y - from.y) * up, from.z + (to.z - from.z) * up)
            end
        end
        add(cue[1], 'effect', cue, to.x, to.y, to.z)
    end
    for i, m in ipairs(list) do m.n = i end
    table.sort(list, function(a, b) if a.t ~= b.t then return a.t < b.t end return a.n < b.n end)
    run.moments, run.at, run.length = list, 1, Show.Length(run.show)
    return run
end

local LATE = 400 -- ms; older moments are gone: late joiners and frozen games do not get a backlog

--- Calls fire(moment) for everything due at the time now. Returns the ms until the next moment, or nil when nothing is left.
function Player.Step(run, now, fire)
    local pos = now - run.start
    while true do
        local m = run.moments[run.at]
        if not m then return nil end
        if m.t > pos then return m.t - pos end
        run.at = run.at + 1
        if pos - m.t <= LATE then fire(m) end
    end
end

function Player.Over(run, now) return now - run.start > run.length end
