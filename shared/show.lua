-- What a show is, and the check that every show has to pass. No natives in here.
--   show  = { id, name, message, zero, cues = { cue, ... } }
--   cue   = { ms, track, effect, colour, height, size, angle }
-- zero is the moment of the show, in ms, that a countdown counts to.
Show = {}

Show.TRACKS = 8

-- kind 'ground': the effect starts at the launch point and brings its own trail, ms is the ignition.
-- kind 'air': the effect is a burst in the sky, ms is the burst, the launch happens Show.Rise() earlier.
-- tint: takes the colour of the cue. The others have their own colours.
Show.EFFECTS = {
    rocket     = { kind = 'ground', tint = true },
    mortar     = { kind = 'ground', tint = true },
    candle     = { kind = 'ground', tint = true },
    fountain   = { kind = 'ground', tint = true },
    peony      = { kind = 'air' },
    salute     = { kind = 'air' },
    fizzle     = { kind = 'air' },
    burst_rwb  = { kind = 'air' },
    ring_rwb   = { kind = 'air' },
    spiral_rwb = { kind = 'air' },
    repeat_rwb = { kind = 'air' },
    burst_rgw  = { kind = 'air' },
    ring_rgw   = { kind = 'air' },
    spiral_rgw = { kind = 'air' },
    repeat_rgw = { kind = 'air' },
}

Show.TAIL = 5000 -- ms after the last cue until the show is over

--- Flight time to a height, in ms
function Show.Rise(height) return math.floor(900 + height * 9) end

local function num(v, lo, hi)
    v = tonumber(v)
    if not v or v ~= v or v < lo or v > hi then return nil end
    return v
end
Show.Num = num

--- One line of plain text with at most max characters, or nil
function Show.Text(v, max)
    if type(v) ~= 'string' or #v > max * 4 then return nil end
    v = v:gsub('%c', ' '):gsub('^%s+', ''):gsub('%s+$', '')
    local n = utf8.len(v)
    if not n or n > max then return nil end
    return v
end

--- Returns a clean copy that holds nothing but known, valid fields. Otherwise nil and an error key.
function Show.Clean(raw)
    if type(raw) ~= 'table' or type(raw.cues) ~= 'table' then return nil, 'bad_show' end
    local name = Show.Text(raw.name, 40)
    if not name or name == '' then return nil, 'bad_name' end
    local message = Show.Text(raw.message or '', 60)
    if not message then return nil, 'bad_message' end
    local count = #raw.cues
    if count == 0 then return nil, 'empty_show' end
    if count > Config.MaxCues then return nil, 'too_many_cues' end
    local longest, cues = Config.MaxLength * 1000, {}
    for i = 1, count do
        local c = raw.cues[i]
        if type(c) ~= 'table' or type(c[3]) ~= 'string' or not Show.EFFECTS[c[3]] then return nil, 'bad_cue' end
        local t, track, height, size, angle = num(c[1], 0, longest), num(c[2], 1, Show.TRACKS), num(c[5], 0, 200), num(c[6], 0.3, 4), num(c[7], -45, 45)
        if not (t and track and height and size and angle) or track % 1 ~= 0 then return nil, 'bad_cue' end
        if type(c[4]) ~= 'string' or not c[4]:match('^%x%x%x%x%x%x$') then return nil, 'bad_cue' end
        cues[i] = { math.floor(t + 0.5), math.floor(track), c[3], c[4]:lower(), math.floor(height + 0.5), math.floor(size * 10 + 0.5) / 10, math.floor(angle + 0.5) }
    end
    table.sort(cues, function(a, b) if a[1] ~= b[1] then return a[1] < b[1] end return a[2] < b[2] end)
    for i = Config.MaxPerSecond + 1, count do
        if cues[i][1] - cues[i - Config.MaxPerSecond][1] < 1000 then return nil, 'too_dense' end
    end
    local zero = num(raw.zero or 0, 0, longest)
    if not zero then return nil, 'bad_show' end
    return { name = name, message = message, zero = math.floor(zero), cues = cues }
end

--- Length in ms, including the last sparks
function Show.Length(show) return math.max(show.zero, show.cues[#show.cues][1]) + Show.TAIL end

--- Returns a clean list of launch points, or nil and an error key
function Show.CleanPoints(raw)
    if type(raw) ~= 'table' or #raw < 1 or #raw > Show.TRACKS then return nil, 'bad_points' end
    local out = {}
    for i = 1, #raw do
        local p = raw[i]
        if type(p) ~= 'table' and type(p) ~= 'vector3' then return nil, 'bad_points' end
        local x, y, z = num(p.x, -10000, 10000), num(p.y, -10000, 10000), num(p.z, -200, 2500)
        if not (x and y and z) then return nil, 'bad_points' end
        out[i] = { x = math.floor(x * 10 + 0.5) / 10, y = math.floor(y * 10 + 0.5) / 10, z = math.floor(z * 10 + 0.5) / 10 }
        if ((out[i].x - out[1].x) ^ 2 + (out[i].y - out[1].y) ^ 2) ^ 0.5 > 1500 then return nil, 'too_far_apart' end
    end
    return out
end

--- Direction in which angles lean: along the row, from the first point to the last
function Show.Axis(points)
    local a, b = points[1], points[#points]
    local dx, dy = b.x - a.x, b.y - a.y
    local len = (dx * dx + dy * dy) ^ 0.5
    if len < 0.5 then return 1.0, 0.0 end
    return dx / len, dy / len
end

--- Launch point of a cue and the place where its effect happens
function Show.Where(points, ax, ay, cue)
    local p = points[(cue[2] - 1) % #points + 1]
    if Show.EFFECTS[cue[3]].kind == 'ground' then return p, p end
    local lean = math.tan(math.rad(cue[7])) * cue[5]
    return p, { x = p.x + ax * lean, y = p.y + ay * lean, z = p.z + cue[5] }
end
