-- Setting launch points: walk around, look, press a key. The list of points is shown by the page.
Placing = { active = false }

local MAX = Show.TRACKS

--- Runs until Enter or Backspace on an empty list. Returns the points, or nil when it was cancelled.
function Placing.Run(points)
    if Placing.active then return nil end
    Placing.active = true
    points = points or {}
    local result
    Page('placing', { count = #points, max = MAX })
    while Placing.active do -- markers and keys need every frame
        local aim = World.Aim()
        for i, p in ipairs(points) do World.Marker(p, 226, 73, 47, i == 1 and 2.2 or 1.4) end
        if aim then World.Marker(aim, 239, 230, 210, 0.4) end
        for _, control in ipairs({ 24, 25, 38, 140, 141, 142, 177, 191, 199, 200 }) do DisableControlAction(0, control, true) end
        if aim and #points < MAX and (IsDisabledControlJustPressed(0, 38) or IsDisabledControlJustPressed(0, 24)) then       -- E, left mouse
            points[#points + 1] = { x = aim.x, y = aim.y, z = aim.z }
            Page('placing', { count = #points, max = MAX })
        elseif IsDisabledControlJustPressed(0, 177) then                                                                     -- Backspace, Esc, right mouse
            if #points == 0 then break end
            points[#points] = nil
            Page('placing', { count = #points, max = MAX })
        elseif IsDisabledControlJustPressed(0, 191) and #points > 0 then                                                     -- Enter
            result = points
            break
        end
        if IsEntityDead(PlayerPedId()) then break end
        Wait(0)
    end
    Placing.active = false
    Page('placing', false)
    Wait(200) -- the key that ended it must not reach the game
    return result
end
