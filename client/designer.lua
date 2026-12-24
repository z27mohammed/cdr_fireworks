-- Opens the page and carries its questions to the server.
local isOpen, lastId, waiting = false, 0, {}

local function ask(action, data)
    lastId = lastId + 1
    local id, p = lastId, promise.new()
    waiting[id] = p
    TriggerLatentServerEvent('cdr_fireworks:request', 200000, id, action, data)
    SetTimeout(15000, function()
        if waiting[id] then waiting[id] = nil p:resolve({ false, 'timeout' }) end
    end)
    local answer = Citizen.Await(p)
    return answer[1], answer[2]
end

RegisterNetEvent('cdr_fireworks:reply', function(id, result, err)
    local p = waiting[id]
    if p then waiting[id] = nil p:resolve({ result, err }) end
end)

local function focus(on)
    isOpen = on
    SetNuiFocus(on, on)
end

local function open()
    if isOpen or Placing.active then return end
    StopAlone()
    local state, err = ask('open')
    if not state then return Page('notice', { key = err }) end
    focus(true)
    Page('open', state)
end
RegisterNetEvent('cdr_fireworks:open', open)

RegisterNetEvent('cdr_fireworks:state', function(state)
    if isOpen or Placing.active then Page('state', state) end
end)

RegisterNUICallback('close', function(_, cb)
    focus(false)
    if not Placing.active then TriggerLatentServerEvent('cdr_fireworks:request', 200000, 0, 'close') end
    cb(1)
end)

local WEB = { load = true, saveShow = true, deleteShow = true, savePlace = true, deletePlace = true, saveEntry = true, deleteEntry = true, start = true, stop = true }

--- The page asks for something that the server has to do
RegisterNUICallback('request', function(d, cb)
    if type(d) ~= 'table' or not WEB[d.action] then return cb({ err = 'unknown' }) end
    if d.action == 'start' and type(d.data) == 'table' and d.data.here then d.data.points = World.Row(Show.Num(d.data.here, 1, Show.TRACKS) or 5) end
    local result, err = ask(d.action, d.data)
    cb({ result = result, err = err })
end)

-- Only for this player and always in front of him: the show as it is in the editor right now
RegisterNUICallback('tryOut', function(d, cb)
    local show, err = Show.Clean(d.show)
    if not show then return cb({ err = err }) end
    local tracks = 1
    for _, cue in ipairs(show.cues) do tracks = math.max(tracks, cue[2]) end
    focus(false)
    PlayAlone(show, World.Row(tracks))
    Page('notice', { key = 'ok_alone', vars = { command = '/' .. Config.Command } })
    cb({ result = true })
end)

RegisterNUICallback('place', function(d, cb)
    focus(false)
    cb({ result = true })
    local points = Placing.Run(d.points)
    if points then points = Show.CleanPoints(points) end
    focus(true)
    Page('placed', points or false)
end)

--- Tells the page where a place is, seen from the player: distance in metres
RegisterNUICallback('distance', function(d, cb)
    local p, me = d.point, GetEntityCoords(PlayerPedId())
    cb({ result = p and math.floor(#(me - vector3(p.x + 0.0, p.y + 0.0, p.z + 0.0))) })
end)

RegisterCommand(Config.SettingsCommand, function()
    if isOpen or Placing.active then return end
    focus(true)
    Page('openSettings')
end, false)

CreateThread(function()
    TriggerEvent('chat:addSuggestion', '/' .. Config.SettingsCommand, 'Fireworks: detail, flashes, sound, countdown')
end)
