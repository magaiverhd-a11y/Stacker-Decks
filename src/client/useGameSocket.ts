import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClientMessage,
  CompanionId,
  HeroClassId,
  PrepSkillId,
  RoomState,
  RoomSummaryInfo,
  ServerMessage,
  SkillId,
  TransmuteSkillInput,
  TurnActionOutcome,
  TurnCardId,
  UltimateChoiceId,
} from '../shared/gameTypes';

const SESSION_ROOM_KEY = 'crownfall_room_code';
const SESSION_PLAYER_KEY = 'crownfall_player_id';
const SESSION_NAME_KEY = 'crownfall_player_name';
const SESSION_CLASS_KEY = 'crownfall_player_class';

export function useGameSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);

  const [connected, setConnected] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(() =>
    sessionStorage.getItem(SESSION_PLAYER_KEY)
  );
  const [room, setRoom] = useState<RoomState | null>(null);
  const [openRooms, setOpenRooms] = useState<RoomSummaryInfo[]>([]);
  const [latestOutcome, setLatestOutcome] = useState<TurnActionOutcome | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const clearError = useCallback(() => setErrorMessage(null), []);
  const clearLatestOutcome = useCallback(() => setLatestOutcome(null), []);

  useEffect(() => {
    unmountedRef.current = false;

    function connect() {
      if (unmountedRef.current) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmountedRef.current) return;
        setConnected(true);
        setErrorMessage(null);

        const savedCode = sessionStorage.getItem(SESSION_ROOM_KEY);
        const savedPlayerId = sessionStorage.getItem(SESSION_PLAYER_KEY);
        const savedName = sessionStorage.getItem(SESSION_NAME_KEY) || 'Commander';
        const savedClass =
          (sessionStorage.getItem(SESSION_CLASS_KEY) as HeroClassId) || 'vanguard';

        if (savedCode && savedPlayerId) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              code: savedCode,
              playerName: savedName,
              classId: savedClass,
              playerId: savedPlayerId,
            } satisfies ClientMessage)
          );
        } else {
          ws.send(JSON.stringify({ type: 'room:list' } satisfies ClientMessage));
        }
      };

      ws.onmessage = (ev) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(ev.data)) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'room:list_result':
            setOpenRooms(msg.rooms);
            break;
          case 'room:joined':
            setPlayerId(msg.playerId);
            setRoom(msg.room);
            sessionStorage.setItem(SESSION_ROOM_KEY, msg.roomCode);
            sessionStorage.setItem(SESSION_PLAYER_KEY, msg.playerId);
            break;
          case 'room:state':
            setRoom(msg.room);
            break;
          case 'turn:outcome':
            setLatestOutcome(msg.outcome);
            break;
          case 'error':
            setErrorMessage(msg.message);
            if (msg.message.includes('was not found') || msg.message.includes('already underway')) {
              sessionStorage.removeItem(SESSION_ROOM_KEY);
              sessionStorage.removeItem(SESSION_PLAYER_KEY);
            }
            break;
        }
      };

      ws.onclose = () => {
        if (unmountedRef.current) return;
        setConnected(false);
        reconnectTimerRef.current = setTimeout(connect, 1800);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      unmountedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const createRoom = useCallback(
    (
      playerName: string,
      classId: HeroClassId,
      maxPlayers: number,
      quickSoloBots = false,
      loadout?: {
        prepSkillId?: PrepSkillId;
        ultimateId?: UltimateChoiceId;
        starterCardId?: TurnCardId;
        deckBaseExcludedKeys?: string[];
      }
    ) => {
      sessionStorage.setItem(SESSION_NAME_KEY, playerName);
      sessionStorage.setItem(SESSION_CLASS_KEY, classId);
      setLatestOutcome(null);
      send({
        type: 'room:create',
        playerName,
        classId,
        prepSkillId: loadout?.prepSkillId,
        ultimateId: loadout?.ultimateId,
        starterCardId: loadout?.starterCardId,
        deckBaseExcludedKeys: loadout?.deckBaseExcludedKeys,
        maxPlayers,
        quickSoloBots,
      });
    },
    [send]
  );

  const joinRoom = useCallback(
    (
      code: string,
      playerName: string,
      classId: HeroClassId,
      loadout?: {
        prepSkillId?: PrepSkillId;
        ultimateId?: UltimateChoiceId;
        starterCardId?: TurnCardId;
        deckBaseExcludedKeys?: string[];
      }
    ) => {
      sessionStorage.setItem(SESSION_NAME_KEY, playerName);
      sessionStorage.setItem(SESSION_CLASS_KEY, classId);
      setLatestOutcome(null);
      send({
        type: 'room:join',
        code: code.trim().toUpperCase(),
        playerName,
        classId,
        prepSkillId: loadout?.prepSkillId,
        ultimateId: loadout?.ultimateId,
        starterCardId: loadout?.starterCardId,
        deckBaseExcludedKeys: loadout?.deckBaseExcludedKeys,
      });
    },
    [send]
  );

  const quickmatch = useCallback(
    (
      playerName: string,
      classId: HeroClassId,
      maxPlayers = 2,
      loadout?: {
        prepSkillId?: PrepSkillId;
        ultimateId?: UltimateChoiceId;
        starterCardId?: TurnCardId;
        deckBaseExcludedKeys?: string[];
      }
    ) => {
      sessionStorage.setItem(SESSION_NAME_KEY, playerName);
      sessionStorage.setItem(SESSION_CLASS_KEY, classId);
      setLatestOutcome(null);
      send({
        type: 'room:quickmatch',
        playerName,
        classId,
        deckBaseExcludedKeys: loadout?.deckBaseExcludedKeys,
        maxPlayers,
      });
    },
    [send]
  );

  const leaveRoom = useCallback(() => {
    sessionStorage.removeItem(SESSION_ROOM_KEY);
    sessionStorage.removeItem(SESSION_PLAYER_KEY);
    setRoom(null);
    setLatestOutcome(null);
    send({ type: 'room:leave' });
  }, [send]);

  const refreshRooms = useCallback(() => {
    send({ type: 'room:list' });
  }, [send]);

  const selectClass = useCallback(
    (
      classId: HeroClassId,
      loadout?: {
        prepSkillId?: PrepSkillId;
        ultimateId?: UltimateChoiceId;
        starterCardId?: TurnCardId;
        deckBaseExcludedKeys?: string[];
      }
    ) => {
      sessionStorage.setItem(SESSION_CLASS_KEY, classId);
      send({
        type: 'lobby:select_class',
        classId,
        prepSkillId: loadout?.prepSkillId,
        ultimateId: loadout?.ultimateId,
        starterCardId: loadout?.starterCardId,
        deckBaseExcludedKeys: loadout?.deckBaseExcludedKeys,
      });
    },
    [send]
  );

  const addBot = useCallback(() => send({ type: 'lobby:add_bot' }), [send]);
  const removeBot = useCallback(
    (botId?: string) => send({ type: 'lobby:remove_bot', botId }),
    [send]
  );
  const setMaxPlayers = useCallback(
    (maxPlayers: number) => send({ type: 'lobby:set_max_players', maxPlayers }),
    [send]
  );
  const startMatch = useCallback(() => send({ type: 'lobby:start' }), [send]);

  const pickCard = useCallback(
    (cardId: string) => {
      send({ type: 'prep:pick_card', cardId });
    },
    [send]
  );

  const resignToShopping = useCallback(() => {
    send({ type: 'prep:resign_to_shopping' });
  }, [send]);

  const swapTurnSlots = useCallback(
    (fromIndex: number, toIndex: number) => {
      send({ type: 'slots:swap', fromIndex, toIndex });
    },
    [send]
  );

  const removeTurnSlot = useCallback(
    (slotIndex: number) => {
      send({ type: 'slots:remove', slotIndex });
    },
    [send]
  );

  const assignTurnSlot = useCallback(
    (slotIndex: number, cardId: TurnCardId) => {
      send({ type: 'slots:assign', slotIndex, cardId });
    },
    [send]
  );

  const autofillWaitSlots = useCallback(() => {
    send({ type: 'slots:autofill_wait' });
  }, [send]);

  const assignPassiveSlot = useCallback(
    (slotIndex: number, skillId: SkillId) => {
      send({ type: 'passive:assign', slotIndex, skillId });
    },
    [send]
  );

  const removePassiveSlot = useCallback(
    (slotIndex: number) => {
      send({ type: 'passive:remove', slotIndex });
    },
    [send]
  );

  const assignCompanionSlot = useCallback(
    (slotIndex: number, companionId: CompanionId) => {
      send({ type: 'companion:assign', slotIndex, companionId });
    },
    [send]
  );

  const removeCompanionSlot = useCallback(
    (slotIndex: number) => {
      send({ type: 'companion:remove', slotIndex });
    },
    [send]
  );

  const setPrepStance = useCallback(
    (prepSkillId: PrepSkillId) => {
      send({ type: 'prep:set_stance', prepSkillId });
    },
    [send]
  );

  const setUltimateChoice = useCallback(
    (ultimateId: UltimateChoiceId) => {
      send({ type: 'prep:set_ultimate', ultimateId });
    },
    [send]
  );

  const equipRelic = useCallback(
    (relicId: string, replaceRelicId?: string) => {
      send({ type: 'relic:equip', relicId, replaceRelicId });
    },
    [send]
  );

  const unequipRelic = useCallback(
    (relicId: string) => {
      send({ type: 'relic:unequip', relicId });
    },
    [send]
  );

  const upgradeRelic = useCallback(
    (relicId: string, useMaterials = true) => {
      send({ type: 'relic:upgrade', relicId, useMaterials });
    },
    [send]
  );

  const mergeRelics = useCallback(
    (relicIdA: string, relicIdB: string) => {
      send({ type: 'relic:merge', relicIdA, relicIdB });
    },
    [send]
  );

  const scrapRelic = useCallback(
    (relicId: string) => {
      send({ type: 'relic:scrap', relicId });
    },
    [send]
  );

  const craftRelicFromMaterials = useCallback(() => {
    send({ type: 'blacksmith:craft' });
  }, [send]);

  const closeBlacksmith = useCallback(() => {
    send({ type: 'blacksmith:close' });
  }, [send]);

  const backToShopTrip = useCallback(() => {
    send({ type: 'shop:back_to_trip' });
  }, [send]);

  const buyShopItem = useCallback(
    (itemId: string) => {
      send({ type: 'shop:buy_item', itemId });
    },
    [send]
  );

  const rerollShop = useCallback(() => {
    send({ type: 'shop:reroll' });
  }, [send]);

  const bankSkipShop = useCallback(() => {
    send({ type: 'shop:bank_skip' });
  }, [send]);

  const transmuteShopSkills = useCallback(
    (skills: TransmuteSkillInput[]) => {
      send({ type: 'shop:transmute_skills', skills });
    },
    [send]
  );

  const closeShop = useCallback(() => {
    send({ type: 'shop:close' });
  }, [send]);

  const scrapStationRelic = useCallback(
    (relicId: string) => {
      send({ type: 'scrap:relic', relicId });
    },
    [send]
  );

  const scrapStationMaterials = useCallback(
    (amount: number) => {
      send({ type: 'scrap:materials', amount });
    },
    [send]
  );

  const scrapStationSkill = useCallback(
    (skill: TransmuteSkillInput) => {
      send({ type: 'scrap:skill', skill });
    },
    [send]
  );

  const scrapStationPawnHp = useCallback(() => {
    send({ type: 'scrap:pawn_hp' });
  }, [send]);

  const closeScrapStation = useCallback(() => {
    send({ type: 'scrap:close' });
  }, [send]);

  const rollGamble = useCallback(
    (wager: number) => {
      send({ type: 'gamble:roll', wager });
    },
    [send]
  );

  const rollRelicRoulette = useCallback(
    (relicId: string) => {
      send({ type: 'gamble:relic_spin', relicId });
    },
    [send]
  );

  const rollDicePit = useCallback(
    (betKind: 'materials' | 'hp', amount: number) => {
      send({ type: 'gamble:dice_roll', betKind, amount });
    },
    [send]
  );

  const cancelGamble = useCallback(() => {
    send({ type: 'gamble:cancel' });
  }, [send]);

  const pickLevelUpSkill = useCallback(
    (draftId: string, skillId: SkillId) => {
      send({ type: 'levelup:pick', draftId, skillId });
    },
    [send]
  );

  const proceedToFight = useCallback(() => send({ type: 'prep:proceed_to_fight' }), [send]);
  const finishPrepEarly = useCallback(() => send({ type: 'prep:finish_early' }), [send]);
  const readyForNextStage = useCallback(() => send({ type: 'battle:ready_next' }), [send]);
  const playAgain = useCallback(() => {
    setLatestOutcome(null);
    send({ type: 'game:play_again' });
  }, [send]);

  return {
    connected,
    playerId,
    room,
    openRooms,
    latestOutcome,
    errorMessage,
    clearError,
    clearLatestOutcome,
    createRoom,
    joinRoom,
    quickmatch,
    leaveRoom,
    refreshRooms,
    selectClass,
    addBot,
    removeBot,
    setMaxPlayers,
    startMatch,
    pickCard,
    resignToShopping,
    swapTurnSlots,
    removeTurnSlot,
    assignTurnSlot,
    autofillWaitSlots,
    assignPassiveSlot,
    removePassiveSlot,
    assignCompanionSlot,
    removeCompanionSlot,
    setPrepStance,
    setUltimateChoice,
    equipRelic,
    unequipRelic,
    upgradeRelic,
    mergeRelics,
    scrapRelic,
    craftRelicFromMaterials,
    closeBlacksmith,
    backToShopTrip,
    buyShopItem,
    rerollShop,
    bankSkipShop,
    transmuteShopSkills,
    closeShop,
    scrapStationRelic,
    scrapStationMaterials,
    scrapStationSkill,
    scrapStationPawnHp,
    closeScrapStation,
    rollGamble,
    rollRelicRoulette,
    rollDicePit,
    cancelGamble,
    pickLevelUpSkill,
    proceedToFight,
    finishPrepEarly,
    readyForNextStage,
    playAgain,
  };
}
