import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { createPlayerState, GameRoom } from './src/server/gameRoom';
import { ClientMessage, ServerMessage } from './src/shared/gameTypes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ClientSession {
  ws: WebSocket;
  clientId: string;
  roomCode: string | null;
  playerId: string | null;
}

const rooms = new Map<string, GameRoom>();
const sessions = new Map<WebSocket, ClientSession>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendMsg(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoomState(room: GameRoom): void {
  for (const session of sessions.values()) {
    if (session.roomCode === room.code) {
      sendMsg(session.ws, {
        type: 'room:state',
        room: room.getStateForPlayer(session.playerId ?? undefined),
      });
    }
  }
}

function getOpenRoomSummaries() {
  return [...rooms.values()]
    .filter((r) => r.phase === 'LOBBY' && r.hasConnectedHumans())
    .map((r) => r.getSummary())
    .slice(0, 12);
}

function broadcastRoomListToLobbyBrowsers(): void {
  const list = getOpenRoomSummaries();
  for (const session of sessions.values()) {
    if (!session.roomCode) {
      sendMsg(session.ws, { type: 'room:list_result', rooms: list });
    }
  }
}

function cleanupStaleRooms(): void {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const empty = !room.hasConnectedHumans();
    const idleTooLong = now - room.lastActivityMs > 20 * 60 * 1000;
    if ((empty && now - room.lastActivityMs > 90_000) || idleTooLong) {
      room.clearTimers();
      rooms.delete(code);
    }
  }
}

setInterval(cleanupStaleRooms, 30_000);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getOpenRoomSummaries() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const session: ClientSession = {
      ws,
      clientId,
      roomCode: null,
      playerId: null,
    };
    sessions.set(ws, session);
    sendMsg(ws, { type: 'connected', clientId });
    sendMsg(ws, { type: 'room:list_result', rooms: getOpenRoomSummaries() });

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        sendMsg(ws, { type: 'error', message: 'Invalid command payload.' });
        return;
      }

      handleClientMessage(session, msg);
    });

    ws.on('close', () => {
      if (session.roomCode && session.playerId) {
        const room = rooms.get(session.roomCode);
        if (room) {
          room.markDisconnected(session.playerId);
          if (!room.hasConnectedHumans() && room.phase === 'LOBBY') {
            room.clearTimers();
            rooms.delete(room.code);
          }
        }
      }
      sessions.delete(ws);
      broadcastRoomListToLobbyBrowsers();
    });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Crownfall Arena server listening on http://0.0.0.0:${PORT}`);
  });
}

function handleClientMessage(session: ClientSession, msg: ClientMessage): void {
  const { ws } = session;

  if (msg.type === 'room:list') {
    sendMsg(ws, { type: 'room:list_result', rooms: getOpenRoomSummaries() });
    return;
  }

  if (msg.type === 'room:create') {
    // Leave existing room if any
    leaveCurrentRoom(session);

    const code = generateRoomCode();
    const playerId = session.clientId;
    const playerName = (msg.playerName || 'Commander').trim().slice(0, 18) || 'Commander';
    const maxPlayers = Math.min(8, Math.max(2, msg.maxPlayers ?? 6));
    const hostPlayer = createPlayerState(playerId, playerName, msg.classId, false, undefined, {
      prepSkillId: msg.prepSkillId,
      ultimateId: msg.ultimateId,
      starterCardId: msg.starterCardId,
      deckBaseExcludedKeys: msg.deckBaseExcludedKeys,
    });

    const room = new GameRoom(code, hostPlayer, maxPlayers, (updatedRoom) => {
      broadcastRoomState(updatedRoom);
    });

    rooms.set(code, room);
    session.roomCode = code;
    session.playerId = playerId;

    if (msg.quickSoloBots) {
      room.startMatch(playerId);
    }

    sendMsg(ws, {
      type: 'room:joined',
      roomCode: code,
      playerId,
      room: room.getStateForPlayer(playerId),
    });
    broadcastRoomListToLobbyBrowsers();
    return;
  }

  if (msg.type === 'room:join') {
    const code = (msg.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      sendMsg(ws, { type: 'error', message: `Room "${code}" was not found.` });
      return;
    }

    leaveCurrentRoom(session);
    const targetPlayerId = msg.playerId || session.clientId;
    const res = room.addHumanPlayer(targetPlayerId, msg.playerName, msg.classId, {
      prepSkillId: msg.prepSkillId,
      ultimateId: msg.ultimateId,
      starterCardId: msg.starterCardId,
      deckBaseExcludedKeys: msg.deckBaseExcludedKeys,
    });
    if (typeof res === 'string') {
      sendMsg(ws, { type: 'error', message: res });
      return;
    }

    session.roomCode = code;
    session.playerId = res.id;

    sendMsg(ws, {
      type: 'room:joined',
      roomCode: code,
      playerId: res.id,
      room: room.getStateForPlayer(res.id),
    });
    broadcastRoomListToLobbyBrowsers();
    return;
  }

  if (msg.type === 'room:quickmatch') {
    leaveCurrentRoom(session);
    const playerName = (msg.playerName || 'Commander').trim().slice(0, 18) || 'Commander';

    // Find an open public lobby with room for a human player
    const candidate = [...rooms.values()].find(
      (r) =>
        r.phase === 'LOBBY' &&
        r.hasConnectedHumans() &&
        (r.players.length < r.maxPlayers || r.players.some((p) => p.isBot))
    );

    if (candidate) {
      const res = candidate.addHumanPlayer(session.clientId, playerName, msg.classId, {
        deckBaseExcludedKeys: msg.deckBaseExcludedKeys,
      });
      if (typeof res !== 'string') {
        session.roomCode = candidate.code;
        session.playerId = res.id;
        sendMsg(ws, {
          type: 'room:joined',
          roomCode: candidate.code,
          playerId: res.id,
          room: candidate.getStateForPlayer(res.id),
        });
        broadcastRoomListToLobbyBrowsers();
        return;
      }
    }

    // No open lobby found — create a public matchmaking room waiting for an opponent
    const code = generateRoomCode();
    const playerId = session.clientId;
    const maxPlayers = Math.min(8, Math.max(2, msg.maxPlayers ?? 2));
    const hostPlayer = createPlayerState(playerId, playerName, msg.classId, false, undefined, {
      deckBaseExcludedKeys: msg.deckBaseExcludedKeys,
    });
    const room = new GameRoom(code, hostPlayer, maxPlayers, (updatedRoom) => {
      broadcastRoomState(updatedRoom);
    });
    rooms.set(code, room);
    session.roomCode = code;
    session.playerId = playerId;

    sendMsg(ws, {
      type: 'room:joined',
      roomCode: code,
      playerId,
      room: room.getStateForPlayer(playerId),
    });
    broadcastRoomListToLobbyBrowsers();
    return;
  }

  if (msg.type === 'room:leave') {
    leaveCurrentRoom(session);
    sendMsg(ws, { type: 'room:list_result', rooms: getOpenRoomSummaries() });
    return;
  }

  // All subsequent messages require active room membership (silently ignore stale messages)
  if (!session.roomCode || !session.playerId) {
    return;
  }
  const room = rooms.get(session.roomCode);
  if (!room) {
    session.roomCode = null;
    sendMsg(ws, { type: 'error', message: 'Room no longer exists.' });
    return;
  }

  let err: string | null = null;

  switch (msg.type) {
    case 'lobby:select_class':
      err = room.selectClass(session.playerId, msg.classId, {
        prepSkillId: msg.prepSkillId,
        ultimateId: msg.ultimateId,
        starterCardId: msg.starterCardId,
        deckBaseExcludedKeys: msg.deckBaseExcludedKeys,
      });
      break;
    case 'lobby:add_bot':
      err = room.addBot(session.playerId, msg.classId);
      broadcastRoomListToLobbyBrowsers();
      break;
    case 'lobby:remove_bot':
      err = room.removeBot(session.playerId, msg.botId);
      broadcastRoomListToLobbyBrowsers();
      break;
    case 'lobby:set_max_players':
      err = room.setMaxPlayers(session.playerId, msg.maxPlayers);
      broadcastRoomListToLobbyBrowsers();
      break;
    case 'lobby:start':
      err = room.startMatch(session.playerId);
      broadcastRoomListToLobbyBrowsers();
      break;
    case 'prep:pick_card': {
      const result = room.pickCard(session.playerId, msg.cardId);
      if (result.error) {
        err = result.error;
      } else if (result.outcome) {
        sendMsg(ws, {
          type: 'turn:outcome',
          playerId: session.playerId,
          outcome: result.outcome,
        });
      }
      break;
    }
    case 'prep:resign_to_shopping':
      err = room.resignToShopping(session.playerId);
      break;
    case 'slots:swap':
      err = room.swapTurnSlots(session.playerId, msg.fromIndex, msg.toIndex);
      break;
    case 'slots:remove':
      err = room.removeTurnSlot(session.playerId, msg.slotIndex);
      break;
    case 'slots:assign':
      err = room.assignTurnSlot(session.playerId, msg.slotIndex, msg.cardId);
      break;
    case 'slots:autofill_wait':
      err = room.autofillWaitSlots(session.playerId);
      break;
    case 'passive:assign':
      err = room.assignPassiveSlot(session.playerId, msg.slotIndex, msg.skillId);
      break;
    case 'passive:remove':
      err = room.removePassiveSlot(session.playerId, msg.slotIndex);
      break;
    case 'companion:assign':
      err = room.assignCompanionSlot(session.playerId, msg.slotIndex, msg.companionId);
      break;
    case 'companion:remove':
      err = room.removeCompanionSlot(session.playerId, msg.slotIndex);
      break;
    case 'prep:set_stance':
      err = room.setPrepStance(session.playerId, msg.prepSkillId);
      break;
    case 'prep:set_ultimate':
      err = room.setUltimateChoice(session.playerId, msg.ultimateId);
      break;
    case 'relic:equip':
      err = room.equipRelic(session.playerId, msg.relicId, msg.replaceRelicId);
      break;
    case 'relic:unequip':
      err = room.unequipRelic(session.playerId, msg.relicId);
      break;
    case 'relic:upgrade': {
      const result = room.upgradeRelic(session.playerId, msg.relicId, msg.useMaterials);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'relic:merge': {
      const result = room.mergeRelics(session.playerId, msg.relicIdA, msg.relicIdB);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'relic:scrap': {
      const result = room.scrapRelic(session.playerId, msg.relicId);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'blacksmith:craft': {
      const result = room.craftRelicFromMaterials(session.playerId);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'blacksmith:close':
      err = room.closeBlacksmith(session.playerId);
      break;
    case 'shop:back_to_trip':
      err = room.backToShopTrip(session.playerId);
      break;
    case 'shop:buy_item': {
      const result = room.buyShopItem(session.playerId, msg.itemId);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'shop:reroll':
      err = room.rerollShop(session.playerId);
      break;
    case 'shop:bank_skip': {
      const result = room.bankAndSkipShop(session.playerId);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'shop:transmute_skills': {
      const result = room.transmuteShopSkills(session.playerId, msg.skills);
      if (result.error) {
        err = result.error;
      } else if (result.outcome) {
        sendMsg(ws, {
          type: 'turn:outcome',
          playerId: session.playerId,
          outcome: result.outcome,
        });
      }
      break;
    }
    case 'shop:close':
      err = room.closeShop(session.playerId);
      break;
    case 'scrap:relic': {
      const result = room.scrapStationRelic(session.playerId, msg.relicId);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'scrap:materials': {
      const result = room.scrapStationMaterials(session.playerId, msg.amount);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'scrap:skill': {
      const result = room.scrapStationSkill(session.playerId, msg.skill);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'scrap:pawn_hp': {
      const result = room.scrapStationPawnHp(session.playerId);
      if (result.error) err = result.error;
      else if (result.outcome) {
        sendMsg(ws, { type: 'turn:outcome', playerId: session.playerId, outcome: result.outcome });
      }
      break;
    }
    case 'scrap:close':
      err = room.closeScrapStation(session.playerId);
      break;
    case 'gamble:roll': {
      const result = room.rollGamble(session.playerId, msg.wager);
      if (result.error) {
        err = result.error;
      } else if (result.outcome) {
        sendMsg(ws, {
          type: 'turn:outcome',
          playerId: session.playerId,
          outcome: result.outcome,
        });
      }
      break;
    }
    case 'gamble:relic_spin': {
      const result = room.rollRelicRoulette(session.playerId, msg.relicId);
      if (result.error) {
        err = result.error;
      } else if (result.outcome) {
        sendMsg(ws, {
          type: 'turn:outcome',
          playerId: session.playerId,
          outcome: result.outcome,
        });
      }
      break;
    }
    case 'gamble:dice_roll': {
      const result = room.rollDicePit(session.playerId, msg.betKind, msg.amount);
      if (result.error) {
        err = result.error;
      } else if (result.outcome) {
        sendMsg(ws, {
          type: 'turn:outcome',
          playerId: session.playerId,
          outcome: result.outcome,
        });
      }
      break;
    }
    case 'gamble:cancel':
      err = room.cancelGamble(session.playerId);
      break;
    case 'levelup:pick':
      err = room.pickLevelUpSkill(session.playerId, msg.draftId, msg.skillId);
      break;
    case 'prep:proceed_to_fight':
      err = room.proceedToFight(session.playerId);
      break;
    case 'prep:finish_early':
      err = room.finishPrepEarly(session.playerId);
      break;
    case 'battle:ready_next':
      err = room.readyForNextStage(session.playerId);
      break;
    case 'game:play_again':
      err = room.playAgain(session.playerId);
      broadcastRoomListToLobbyBrowsers();
      break;
  }

  if (err) {
    sendMsg(ws, { type: 'error', message: err });
  }
}

function leaveCurrentRoom(session: ClientSession): void {
  if (!session.roomCode || !session.playerId) return;
  const room = rooms.get(session.roomCode);
  if (room) {
    room.removePlayer(session.playerId);
    if (!room.hasConnectedHumans()) {
      room.clearTimers();
      rooms.delete(room.code);
    }
  }
  session.roomCode = null;
  session.playerId = null;
  broadcastRoomListToLobbyBrowsers();
}

startServer().catch((err) => {
  console.error('Failed to start Crownfall Arena server:', err);
  process.exit(1);
});
