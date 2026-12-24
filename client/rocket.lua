-- A single rocket of a player. The server decides whether he may light one and what it is.
local busy = false

RegisterNetEvent('cdr_fireworks:place', function()
    if busy then return end
    busy = true
    local point = World.PlaceRocket()
    busy = false
    if point then TriggerServerEvent('cdr_fireworks:light', point) else Page('notice', { key = 'no_ground' }) end
end)
