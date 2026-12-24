-- Everything that touches the game world is in this file: particles, light, props, markers, ground.
World = {}

-- burst: ms from the start of the effect until it opens, life: ms until its place is free again
local FX = {
    rocket     = { 'scr_indep_fireworks', 'scr_indep_firework_trailburst', burst = 1400, life = 4500 },
    mortar     = { 'scr_indep_fireworks', 'scr_indep_firework_shotburst', burst = 700, life = 3500 },
    candle     = { 'scr_indep_fireworks', 'scr_indep_firework_starburst', burst = 700, life = 3500 },
    fountain   = { 'scr_indep_fireworks', 'scr_indep_firework_fountain', life = 5000 },
    peony      = { 'proj_indep_firework', 'scr_indep_firework_air_burst', life = 3000 },
    salute     = { 'proj_indep_firework', 'scr_indep_firework_grd_burst', life = 2000 },
    fizzle     = { 'proj_indep_firework_v2', 'scr_xmas_firework_burst_fizzle', life = 3500 },
    burst_rwb  = { 'proj_indep_firework_v2', 'scr_firework_indep_burst_rwb', life = 3500 },
    ring_rwb   = { 'proj_indep_firework_v2', 'scr_firework_indep_ring_burst_rwb', life = 3500 },
    spiral_rwb = { 'proj_indep_firework_v2', 'scr_firework_indep_spiral_burst_rwb', life = 3500 },
    repeat_rwb = { 'proj_indep_firework_v2', 'scr_firework_indep_repeat_burst_rwb', life = 4000 },
    burst_rgw  = { 'proj_xmas_firework', 'scr_firework_xmas_burst_rgw', life = 3500 },
    ring_rgw   = { 'proj_xmas_firework', 'scr_firework_xmas_ring_burst_rgw', life = 3500 },
    spiral_rgw = { 'proj_xmas_firework', 'scr_firework_xmas_spiral_burst_rgw', life = 3500 },
    repeat_rgw = { 'proj_xmas_firework', 'scr_firework_xmas_repeat_burst_rgw', life = 4000 },
}
local LAUNCH = { 'proj_indep_firework_v2', 'scr_xmas_firework_sparkle_spawn', life = 1200 }
local TRAIL = { 'scr_indep_fireworks', 'scr_indep_firework_trail_spawn', life = 700 }

local loaded, failed = {}, {} -- particle dictionaries
local busy = { effects = {}, sparks = {} } -- when each running effect is over (own timer). Sparks: launches and trails, so they never take the place of a burst
local lights = {}             -- { x, y, z, r, g, b, range, from, to }

local function rgb(hex) return tonumber(hex:sub(1, 2), 16), tonumber(hex:sub(3, 4), 16), tonumber(hex:sub(5, 6), 16) end

local function load(dict)
    if loaded[dict] or failed[dict] then return end
    loaded[dict] = 'waiting'
    RequestNamedPtfxAsset(dict)
    CreateThread(function()
        local stop = GetGameTimer() + 10000
        while not HasNamedPtfxAssetLoaded(dict) do
            if GetGameTimer() > stop then
                loaded[dict], failed[dict] = nil, true
                print(('[cdr_fireworks] particle dictionary "%s" did not load, its effects are left out'):format(dict))
                return
            end
            Wait(50)
        end
        if loaded[dict] then loaded[dict] = 'ready' else RemoveNamedPtfxAsset(dict) end
    end)
end

--- Loads what a show needs. Call it a few seconds before the first effect.
function World.Load(show)
    load(LAUNCH[1])
    load(TRAIL[1])
    for _, cue in ipairs(show.cues) do load(FX[cue[3]][1]) end
end

--- Gives all particle dictionaries back
function World.Release()
    for dict, how in pairs(loaded) do
        if how == 'ready' then RemoveNamedPtfxAsset(dict) end
        loaded[dict] = nil
    end
    failed, busy, lights = {}, { effects = {}, sparks = {} }, {}
end

local function room(kind, limit)
    local now, list = GetGameTimer(), busy[kind]
    for i = #list, 1, -1 do if list[i] < now then table.remove(list, i) end end
    return #list < limit
end

local function play(kind, fx, x, y, z, scale, colour)
    if loaded[fx[1]] ~= 'ready' then return false end
    UseParticleFxAsset(fx[1])
    if colour then
        local r, g, b = rgb(colour)
        SetParticleFxNonLoopedColour(r / 255, g / 255, b / 255)
    end
    StartParticleFxNonLoopedAtCoord(fx[2], x, y, z, 0.0, 0.0, 0.0, scale + 0.0, false, false, false)
    table.insert(busy[kind], GetGameTimer() + fx.life)
    return true
end

local LIGHT = 450 -- ms
local lighting = false
local function light(x, y, z, colour, size, delay, strength)
    if not Config.Lights or strength <= 0 or #lights >= 8 then return end
    local r, g, b = rgb(colour)
    local from = GetGameTimer() + delay
    lights[#lights + 1] = { x, y, z, r, g, b, 90.0 * size, from, from + LIGHT, strength }
    if lighting then return end
    lighting = true
    CreateThread(function() -- a light has to be drawn in every frame, so this loop lives as long as there is one
        while #lights > 0 do
            local now = GetGameTimer()
            for i = #lights, 1, -1 do
                local l = lights[i]
                if now >= l[9] then table.remove(lights, i)
                elseif now >= l[8] then DrawLightWithRange(l[1], l[2], l[3], l[4], l[5], l[6], l[7], 12.0 * l[10] * (l[9] - now) / LIGHT) end
            end
            Wait(0)
        end
        lighting = false
    end)
end

local LIGHT_COLOUR = { peony = 'ffd9a0', salute = 'ffffff', fizzle = 'fff2cf' }
local function lightColour(cue)
    if Show.EFFECTS[cue[3]].tint then return cue[4] end
    return LIGHT_COLOUR[cue[3]] or (cue[3]:find('rwb') and 'c9d8ff' or 'ffd0c0')
end

--- One moment of a show, see client/player.lua. sound(kind, distance, size, delay) is called for what can be heard.
function World.Fire(m, sound)
    local cue, set = m.cue, Settings.values
    if set.flashes == 'off' and cue[3] == 'salute' then return end
    local pos = GetFinalRenderedCamCoord()
    local far = #(pos - vector3(m.x, m.y, m.z))
    if m.kind ~= 'trail' and Config.SoundDistance > 0 and far < Config.SoundDistance then
        sound(m.kind == 'launch' and 'launch' or cue[3], far, cue[6], FX[cue[3]].burst or 0)
    end
    if far > Config.ViewDistance then return end
    local low = set.detail == 'low'
    local limit = low and Config.MaxEffectsLow or Config.MaxEffects
    if m.kind == 'trail' then
        if not low and room('sparks', limit * 0.4) then play('sparks', TRAIL, m.x, m.y, m.z, 1.0, 'ffd9a0') end
    elseif m.kind == 'launch' then
        if room('sparks', limit * 0.5) then play('sparks', LAUNCH, m.x, m.y, m.z, 1.0) end
    elseif room('effects', limit) then
        local fx = FX[cue[3]]
        if play('effects', fx, m.x, m.y, m.z, cue[6], Show.EFFECTS[cue[3]].tint and cue[4]) and cue[3] ~= 'fountain' then
            light(m.x, m.y, m.z + (fx.burst and 40.0 or 0.0), lightColour(cue), cue[6], fx.burst or 0, set.flashes == 'full' and 1.0 or set.flashes == 'soft' and 0.35 or 0)
        end
    end
end

-- rocket prop ------------------------------------------------------------------
local PROP = `ind_prop_firework_03`

--- Puts a box on the ground, seen only by this player. Returns nil when the model is missing.
function World.Prop(p)
    if not IsModelInCdimage(PROP) then return nil end
    RequestModel(PROP)
    local stop = GetGameTimer() + 3000
    while not HasModelLoaded(PROP) do
        if GetGameTimer() > stop then return nil end
        Wait(0)
    end
    local prop = CreateObject(PROP, p.x + 0.0, p.y + 0.0, p.z + 0.0, false, false, false)
    PlaceObjectOnGroundProperly(prop)
    FreezeEntityPosition(prop, true)
    SetModelAsNoLongerNeeded(PROP)
    return prop
end
function World.RemoveProp(prop) if prop and DoesEntityExist(prop) then DeleteEntity(prop) end end

--- Height of what one stands on at this place: the ground, a roof or a pier, or the water when that is higher. nil = nothing is loaded there
local function surface(x, y, z)
    local found, ground = GetGroundZFor_3dCoord(x, y, z, true)
    local wet, level = GetWaterHeightNoWaves(x, y, z)
    if wet and (not found or level > ground) then return level end
    return found and ground or nil
end

--- Kneels down and puts the box on the ground. Returns the point in front of the player.
function World.PlaceRocket()
    local ped, dict = PlayerPedId(), 'anim@mp_fireworks'
    if IsPedInAnyVehicle(ped, false) or IsEntityDead(ped) or IsPedSwimming(ped) then return nil end
    local p = GetOffsetFromEntityInWorldCoords(ped, 0.0, 1.2, 0.0)
    local z = surface(p.x, p.y, p.z + 0.5)
    if not z or math.abs(z - p.z) > 3.0 then return nil end
    RequestAnimDict(dict)
    local stop = GetGameTimer() + 2000
    while not HasAnimDictLoaded(dict) and GetGameTimer() < stop do Wait(0) end
    if HasAnimDictLoaded(dict) then
        TaskPlayAnim(ped, dict, 'place_firework_3_box', 3.0, 3.0, 1800, 0, 0.0, false, false, false)
        Wait(1800)
        RemoveAnimDict(dict)
    end
    return { x = p.x, y = p.y, z = z }
end

-- launch points ------------------------------------------------------------------
local AHEAD, GAP = 100.0, 12.0 -- far enough away that nobody has to look straight up

--- A row of points in front of the player, across his line of sight
function World.Row(count)
    local ped, row = PlayerPedId(), {}
    for i = 1, count do
        local p = GetOffsetFromEntityInWorldCoords(ped, (i - (count + 1) / 2) * GAP, AHEAD, 0.0)
        local z = surface(p.x, p.y, p.z + 60.0)
        row[i] = { x = p.x, y = p.y, z = z and math.abs(z - p.z) < 60.0 and z or p.z }
    end
    return row
end

--- What the camera points at, up to 150 m away, or nil
function World.Aim()
    local from, rot = GetGameplayCamCoord(), GetGameplayCamRot(2)
    local x, z = math.rad(rot.x), math.rad(rot.z)
    local dir = vector3(-math.sin(z) * math.abs(math.cos(x)), math.cos(z) * math.abs(math.cos(x)), math.sin(x))
    local to = from + dir * 150.0
    local ray = StartExpensiveSynchronousShapeTestLosProbe(from.x, from.y, from.z, to.x, to.y, to.z, 1 + 16 + 128, PlayerPedId(), 4) -- map, objects, rivers
    local _, hit, at = GetShapeTestResult(ray)
    if hit ~= 1 and hit ~= true then at = nil end
    -- the ray goes through the sea down to its bed, the surface has a probe of its own
    local wet, water = TestProbeAgainstWater(from.x, from.y, from.z, to.x, to.y, to.z)
    if (wet == 1 or wet == true) and (not at or #(water - from) < #(at - from)) then at = water end
    return at
end

function World.Marker(p, r, g, b, tall)
    DrawMarker(1, p.x, p.y, p.z, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.9, 0.9, tall, r, g, b, 170, false, false, 2, false, nil, nil, false)
end
