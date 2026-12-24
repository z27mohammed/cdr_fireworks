-- Time zones and "when is the next one". No natives in here.
When = {}

-- name -> minutes to UTC in winter, daylight saving rule
local ZONES = {
    ['Africa/Algiers'] = { 60 }, ['Africa/Cairo'] = { 120, 'EG' }, ['Africa/Casablanca'] = { 0 }, ['Africa/Johannesburg'] = { 120 },
    ['Africa/Lagos'] = { 60 }, ['Africa/Nairobi'] = { 180 }, ['Africa/Tripoli'] = { 120 }, ['Africa/Tunis'] = { 60 }, ['America/Anchorage'] = { -540, 'US' },
    ['America/Argentina/Buenos_Aires'] = { -180 }, ['America/Asuncion'] = { -180 }, ['America/Bogota'] = { -300 }, ['America/Caracas'] = { -240 },
    ['America/Chicago'] = { -360, 'US' }, ['America/Costa_Rica'] = { -360 }, ['America/Denver'] = { -420, 'US' }, ['America/Guatemala'] = { -360 },
    ['America/Guayaquil'] = { -300 }, ['America/Halifax'] = { -240, 'US' }, ['America/La_Paz'] = { -240 }, ['America/Lima'] = { -300 },
    ['America/Los_Angeles'] = { -480, 'US' }, ['America/Mexico_City'] = { -360 }, ['America/Montevideo'] = { -180 }, ['America/New_York'] = { -300, 'US' },
    ['America/Panama'] = { -300 }, ['America/Phoenix'] = { -420 }, ['America/Puerto_Rico'] = { -240 }, ['America/Santiago'] = { -240, 'CL' },
    ['America/Santo_Domingo'] = { -240 }, ['America/Sao_Paulo'] = { -180 }, ['America/Toronto'] = { -300, 'US' }, ['America/Vancouver'] = { -420 },
    ['Asia/Almaty'] = { 300 }, ['Asia/Amman'] = { 180 }, ['Asia/Baghdad'] = { 180 }, ['Asia/Bahrain'] = { 180 }, ['Asia/Baku'] = { 240 },
    ['Asia/Bangkok'] = { 420 }, ['Asia/Beirut'] = { 120, 'LB' }, ['Asia/Damascus'] = { 180 }, ['Asia/Dhaka'] = { 360 }, ['Asia/Dubai'] = { 240 },
    ['Asia/Ho_Chi_Minh'] = { 420 }, ['Asia/Hong_Kong'] = { 480 }, ['Asia/Jakarta'] = { 420 }, ['Asia/Karachi'] = { 300 }, ['Asia/Kolkata'] = { 330 },
    ['Asia/Kuala_Lumpur'] = { 480 }, ['Asia/Kuwait'] = { 180 }, ['Asia/Manila'] = { 480 }, ['Asia/Muscat'] = { 240 }, ['Asia/Qatar'] = { 180 },
    ['Asia/Riyadh'] = { 180 }, ['Asia/Seoul'] = { 540 }, ['Asia/Shanghai'] = { 480 }, ['Asia/Singapore'] = { 480 }, ['Asia/Taipei'] = { 480 },
    ['Asia/Tashkent'] = { 300 }, ['Asia/Tbilisi'] = { 240 }, ['Asia/Tokyo'] = { 540 }, ['Asia/Yerevan'] = { 240 }, ['Atlantic/Azores'] = { -60, 'EU' },
    ['Atlantic/Canary'] = { 0, 'EU' }, ['Atlantic/Reykjavik'] = { 0 }, ['Australia/Adelaide'] = { 570, 'AU' }, ['Australia/Brisbane'] = { 600 },
    ['Australia/Hobart'] = { 600, 'AU' }, ['Australia/Melbourne'] = { 600, 'AU' }, ['Australia/Perth'] = { 480 }, ['Australia/Sydney'] = { 600, 'AU' },
    ['Europe/Amsterdam'] = { 60, 'EU' }, ['Europe/Athens'] = { 120, 'EU' }, ['Europe/Belgrade'] = { 60, 'EU' }, ['Europe/Berlin'] = { 60, 'EU' },
    ['Europe/Bratislava'] = { 60, 'EU' }, ['Europe/Brussels'] = { 60, 'EU' }, ['Europe/Bucharest'] = { 120, 'EU' }, ['Europe/Budapest'] = { 60, 'EU' },
    ['Europe/Copenhagen'] = { 60, 'EU' }, ['Europe/Dublin'] = { 0, 'EU' }, ['Europe/Helsinki'] = { 120, 'EU' }, ['Europe/Istanbul'] = { 180 },
    ['Europe/Kiev'] = { 120, 'EU' }, ['Europe/Kyiv'] = { 120, 'EU' }, ['Europe/Lisbon'] = { 0, 'EU' }, ['Europe/Ljubljana'] = { 60, 'EU' },
    ['Europe/London'] = { 0, 'EU' }, ['Europe/Luxembourg'] = { 60, 'EU' }, ['Europe/Madrid'] = { 60, 'EU' }, ['Europe/Malta'] = { 60, 'EU' },
    ['Europe/Minsk'] = { 180 }, ['Europe/Moscow'] = { 180 }, ['Europe/Oslo'] = { 60, 'EU' }, ['Europe/Paris'] = { 60, 'EU' },
    ['Europe/Podgorica'] = { 60, 'EU' }, ['Europe/Prague'] = { 60, 'EU' }, ['Europe/Riga'] = { 120, 'EU' }, ['Europe/Rome'] = { 60, 'EU' },
    ['Europe/Sarajevo'] = { 60, 'EU' }, ['Europe/Skopje'] = { 60, 'EU' }, ['Europe/Sofia'] = { 120, 'EU' }, ['Europe/Stockholm'] = { 60, 'EU' },
    ['Europe/Tallinn'] = { 120, 'EU' }, ['Europe/Tirane'] = { 60, 'EU' }, ['Europe/Vienna'] = { 60, 'EU' }, ['Europe/Vilnius'] = { 120, 'EU' },
    ['Europe/Warsaw'] = { 60, 'EU' }, ['Europe/Zagreb'] = { 60, 'EU' }, ['Europe/Zurich'] = { 60, 'EU' }, ['Pacific/Auckland'] = { 720, 'NZ' },
    ['Pacific/Honolulu'] = { -600 }, ['UTC'] = { 0 },
}

--- Days since 1970-01-01 (Gregorian calendar)
local function days(y, m, d)
    if m <= 2 then y = y - 1 end
    local era = y // 400
    local yoe = y - era * 400
    local doy = (153 * (m + (m > 2 and -3 or 9)) + 2) // 5 + d - 1
    return era * 146097 + yoe * 365 + yoe // 4 - yoe // 100 + doy - 719468
end
--- Seconds since 1970 of a date without any time zone
local function stamp(y, m, d, h, mi) return days(y, m, d) * 86400 + (h or 0) * 3600 + (mi or 0) * 60 end
--- The first Sunday (0), Monday (1) ... on or after a date, and the last one of a month
local function from(y, m, d, weekday)
    local day = days(y, m, d)
    return day + (weekday - day - 4) % 7 -- day 0 (1970-01-01) was a Thursday
end
local function last(y, m, weekday) return from(y, m + 1, 1, weekday) - 7 end

-- Is it summer time? off = distance to UTC in winter, in seconds. The hours are those of the law: EU and Chile by UTC, the others by local time.
local SUMMER = {
    EU = function(y, utc) return utc >= last(y, 3, 0) * 86400 + 3600 and utc < last(y, 10, 0) * 86400 + 3600 end,
    US = function(y, utc, off) return utc >= from(y, 3, 8, 0) * 86400 + 7200 - off and utc < from(y, 11, 1, 0) * 86400 + 3600 - off end,
    AU = function(y, utc, off) return utc < from(y, 4, 1, 0) * 86400 + 7200 - off or utc >= from(y, 10, 1, 0) * 86400 + 7200 - off end,
    NZ = function(y, utc, off) return utc < from(y, 4, 1, 0) * 86400 + 7200 - off or utc >= last(y, 9, 0) * 86400 + 7200 - off end,
    CL = function(y, utc) return utc < from(y, 4, 2, 0) * 86400 + 10800 or utc >= from(y, 9, 2, 0) * 86400 + 14400 end,
    EG = function(y, utc, off) return utc >= last(y, 4, 5) * 86400 - off and utc < last(y, 10, 4) * 86400 + 82800 - off end,
    LB = function(y, utc, off) return utc >= last(y, 3, 0) * 86400 - off and utc < last(y, 10, 0) * 86400 - 3600 - off end,
}

--- Seconds to add to UTC in this zone at this moment. nil = unknown zone
function When.Offset(zone, utc)
    if zone == 'server' then
        local l, u = os.date('*t', utc), os.date('!*t', utc)
        return stamp(l.year, l.month, l.day, l.hour, l.min) - stamp(u.year, u.month, u.day, u.hour, u.min)
    end
    local z = ZONES[zone]
    if z then
        local off = z[1] * 60
        return off + (z[2] and SUMMER[z[2]](tonumber(os.date('!%Y', utc + off)), utc, off) and 3600 or 0)
    end
    local sign, h, m = tostring(zone):match('^([+-])(%d%d?):?(%d?%d?)$')
    h, m = tonumber(h), tonumber(m) or 0
    if not h or h > 14 or m > 59 then return nil end
    return (sign == '-' and -1 or 1) * (h * 3600 + m * 60)
end

--- Local date and time -> UTC seconds. A time that is skipped in spring moves forward by an hour.
function When.ToUtc(zone, y, m, d, h, mi)
    local s = stamp(y, m, d, h, mi)
    local off = When.Offset(zone, s - When.Offset(zone, s))
    local utc = s - off
    if When.Offset(zone, utc) ~= off then utc = s - When.Offset(zone, s - 86400) end
    return utc
end

--- UTC seconds -> 'YYYY-MM-DD HH:MM' in the zone
function When.Local(zone, utc) return os.date('!%Y-%m-%d %H:%M', utc + When.Offset(zone, utc)) end

--- 'YYYY-MM-DD HH:MM' -> y, m, d, h, mi or nil. Dates that do not exist are refused.
function When.Parse(text)
    if type(text) ~= 'string' then return nil end
    local y, m, d, h, mi = text:match('^(%d%d%d%d)%-(%d%d)%-(%d%d) (%d%d):(%d%d)$')
    y, m, d, h, mi = tonumber(y), tonumber(m), tonumber(d), tonumber(h), tonumber(mi)
    if not y or y < 2024 or y > 2100 or m < 1 or m > 12 or d < 1 or h > 23 or mi > 59 then return nil end
    if d > (m == 12 and 31 or days(y, m + 1, 1) - days(y, m, 1)) then return nil end
    return y, m, d, h, mi
end

--- Next target of a schedule entry in UTC seconds, or nil when there is none left.
--- before, after: how long the show runs before and after its target, in seconds. A show that is under way still counts.
function When.Next(entry, zone, now, after)
    local y, m, d, h, mi = When.Parse(entry.at)
    if not y then return nil end
    local first = When.ToUtc(zone, y, m, d, h, mi)
    if first + after > now then return first end
    if entry.every == 'day' or entry.every == 'week' then
        local step = entry.every == 'day' and 1 or 7
        local n = math.max(0, (now - after - first) // (step * 86400) - 1)
        for i = n, n + 4 do
            local date = os.date('!*t', (days(y, m, d) + i * step) * 86400)
            local t = When.ToUtc(zone, date.year, date.month, date.day, h, mi)
            if t + after > now then return t end
        end
    elseif entry.every == 'year' then
        local this = tonumber(os.date('!%Y', now))
        for yy = math.max(y, this - 1), this + 9 do
            if When.Parse(('%04d-%02d-%02d %02d:%02d'):format(yy, m, d, h, mi)) then -- 29 February
                local t = When.ToUtc(zone, yy, m, d, h, mi)
                if t + after > now then return t end
            end
        end
    end
    return nil
end
