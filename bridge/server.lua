-- Everything that depends on a framework. Change it here if your server is special.
Bridge = {}

local function started(name) return GetResourceState(name) == 'started' end

local QBCore, ESX
if started('qbx_core') then Bridge.framework = 'qbox'
elseif started('qb-core') then Bridge.framework, QBCore = 'qbcore', exports['qb-core']:GetCoreObject()
elseif started('es_extended') then Bridge.framework, ESX = 'esx', exports.es_extended:getSharedObject()
else
    Bridge.framework = 'standalone'
    AddEventHandler('onResourceStart', function(name)
        if name == 'qbx_core' or name == 'qb-core' or name == 'es_extended' then
            print(('[cdr_fireworks] %s has started after this script, so its groups, jobs and items are not used. Put "ensure cdr_fireworks" below it in server.cfg'):format(name))
        end
    end)
end

local function qbPlayer(src)
    if Bridge.framework == 'qbox' then return exports.qbx_core:GetPlayer(src) end
    if QBCore then return QBCore.Functions.GetPlayer(src) end
end

--- May this player design and start shows?
function Bridge.IsAdmin(src)
    if IsPlayerAceAllowed(tostring(src), Config.Ace) then return true end
    local x = ESX and ESX.GetPlayerFromId(src)
    for _, group in ipairs(Config.Groups) do
        if x then
            if x.getGroup() == group then return true end
        elseif IsPlayerAceAllowed(tostring(src), group) then
            return true -- Qbox and QBCore keep their groups as aces
        end
    end
    if next(Config.Jobs) then
        local p = not x and qbPlayer(src)
        local job = x and x.job or p and p.PlayerData.job
        local grade = job and (type(job.grade) == 'table' and job.grade.level or job.grade)
        local lowest = job and Config.Jobs[job.name]
        if lowest and (tonumber(grade) or 0) >= lowest then return true end
    end
    return false
end

--- Calls fn(src) when a player uses the item. Returns false when there is nothing that knows items.
function Bridge.OnItem(item, fn)
    if Bridge.framework == 'qbox' then exports.qbx_core:CreateUseableItem(item, fn)
    elseif QBCore then QBCore.Functions.CreateUseableItem(item, fn)
    elseif ESX then ESX.RegisterUsableItem(item, fn)
    else return false end
    return true
end

--- Takes one item away. Returns false when the player has none.
function Bridge.TakeItem(src, item)
    if started('ox_inventory') then return exports.ox_inventory:RemoveItem(src, item, 1) and true or false end
    if ESX then
        local x = ESX.GetPlayerFromId(src)
        local have = x and x.getInventoryItem(item)
        if not have or (have.count or 0) < 1 then return false end
        x.removeInventoryItem(item, 1)
        return true
    end
    if started('qb-inventory') then return exports['qb-inventory']:RemoveItem(src, item, 1, false, 'cdr_fireworks') and true or false end
    local p = qbPlayer(src)
    return p and p.Functions.RemoveItem and p.Functions.RemoveItem(item, 1) and true or false
end
