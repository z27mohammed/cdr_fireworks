-- One rocket for a player, from an item or a command. Off by default, see Config.Rocket.
Rocket = {}

local C = Config.Rocket
local ready = {}   -- src -> time of the server clock until which he may light one
local last = {}    -- src -> time of his last rocket
local HOLD = 15000 -- ms he has to put it down

function Rocket.Forget(src) ready[src], last[src] = nil, nil end

local function wait(src)
    local since = last[src] and Now() - last[src] or -1
    local left = since >= 0 and C.cooldown * 1000 - since or 0 -- below 0: the clock was set back
    return left > 0 and math.ceil(left / 1000) or nil
end

--- The item was used or the command typed: the player may now put one rocket down
function Rocket.Offer(src)
    local left = wait(src)
    if left then return TriggerClientEvent('cdr_fireworks:notice', src, 'cooldown', { n = left }) end
    ready[src] = Now() + HOLD
    TriggerClientEvent('cdr_fireworks:place', src)
end

RegisterNetEvent('cdr_fireworks:light', function(point)
    local src = source
    if not C.enabled or not ready[src] or Now() > ready[src] or wait(src) then return end
    ready[src] = nil
    local points = Show.CleanPoints({ point })
    if not points then return end
    local ped = GetPlayerPed(tostring(src))
    local near
    if ped and ped ~= 0 then -- only OneSync knows where players are
        local pos = GetEntityCoords(ped)
        if #(pos - vector3(points[1].x, points[1].y, points[1].z)) > 6.0 then return end
        near = {}
        for _, id in ipairs(GetPlayers()) do
            local other = GetPlayerPed(id)
            if other ~= 0 and #(GetEntityCoords(other) - pos) < Config.ViewDistance + 100.0 then near[#near + 1] = tonumber(id) end
        end
    end
    local effect, colour = C.effects[math.random(#C.effects)], C.colours[math.random(#C.colours)]
    local show = Show.Clean({ name = 'rocket', cues = { { 0, 1, effect, colour, 70, 1.0, 0 } } })
    if not show then return Store.Log(('Config.Rocket: effect "%s" or colour "%s" is not valid'):format(tostring(effect), tostring(colour))) end
    if not C.command and not Bridge.TakeItem(src, C.item) then return TriggerClientEvent('cdr_fireworks:notice', src, 'no_item') end
    last[src] = Now()
    Runs.Start(show, points, { silent = true, lead = C.fuse * 1000, targets = near, prop = true })
end)

if C.enabled then
    if C.command then
        RegisterCommand(C.command, function(src) if src ~= 0 then Rocket.Offer(src) end end, false)
    elseif not Bridge.OnItem(C.item, function(src) Rocket.Offer(src) end) then
        Store.Log('Config.Rocket needs a framework for the item. Without one, set Config.Rocket.command.')
    end
end
