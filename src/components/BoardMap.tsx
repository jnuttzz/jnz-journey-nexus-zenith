import React, { useEffect, useRef, useState } from 'react';
import { getCityCastleSprite, getHeroPoseSprite, getSpecialLandmarkSprite, MAP_SPRITES } from '../data/assets';
import { getHeroByAvatarOrId } from '../data/characters';
import { NODE_MAP, NODES, WORLD_H, WORLD_W, ZONE_H, ZONE_MAP, ZONE_W, ZONES } from '../data/world';
import { ReachablePathInfo } from '../engine/boardEngine';
import { getCurrentPlayer, hasVisitedZone } from '../engine/gameState';
import { GameState, PlayerState } from '../types/game';

interface Props {
  state: GameState;
  viewMode: 'zone' | 'world';
  viewingZoneId: string;
  reachablePaths?: Record<string, ReachablePathInfo>;
  showReachableGuide?: boolean;
  localPlayerId?: string;
  onChangeViewMode: (mode: 'zone' | 'world') => void;
  onSelectZone: (zoneId: string) => void;
  onWorldZoneClick?: (zoneId: string) => void;
  onNodeClick: (nodeId: string) => void;
  onPlayerClick: (playerId: string) => void;
}

export const BoardMap: React.FC<Props> = ({
  state,
  viewMode,
  viewingZoneId,
  reachablePaths = {},
  showReachableGuide = true,
  localPlayerId,
  onChangeViewMode,
  onSelectZone,
  onWorldZoneClick,
  onNodeClick,
  onPlayerClick,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [cam, setCam] = useState({ x: 0, y: 0, w: ZONE_W, h: ZONE_H });
  const camRef = useRef({ x: 0, y: 0, w: ZONE_W, h: ZONE_H });
  const camTargetRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const camSpeedRef = useRef<number>(3.4);
  const camLastTsRef = useRef<number>(0);
  const camRafRef = useRef<number | null>(null);
  const prevZoneRef = useRef<string>(viewingZoneId);
  const prevPlayerIdxRef = useRef<number>(state.currentPlayerIndex);
  const panRef = useRef({ active: false, dragged: false, cx: 0, cy: 0, camX: 0, camY: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const cur = getCurrentPlayer(state);
  const human =
    (localPlayerId ? state.players.find((p) => p.id === localPlayerId) : undefined) ??
    (cur.isHuman ? cur : (state.players.find((p) => p.isHuman) ?? state.players[0]));
  const humanZoneId = NODE_MAP[human.nodeId]?.zoneId ?? 'z_dawn';
  const activeZone = ZONE_MAP[viewingZoneId] ?? ZONES[0];

  const clampZoneCam = (next: { x: number; y: number; w: number; h: number }) => {
    const w = Math.max(760, Math.min(ZONE_W, next.w));
    const h = w * (ZONE_H / ZONE_W);
    if (w >= ZONE_W) return { x: 0, y: 0, w: ZONE_W, h: ZONE_H };
    const x = Math.max(0, Math.min(ZONE_W - w, next.x));
    const y = Math.max(0, Math.min(ZONE_H - h, next.y));
    return { x, y, w, h };
  };

  const stopCamAnim = () => {
    camTargetRef.current = null;
    if (camRafRef.current !== null) {
      window.cancelAnimationFrame(camRafRef.current);
      camRafRef.current = null;
    }
  };

  const setCamImmediate = (next: { x: number; y: number; w: number; h: number }) => {
    stopCamAnim();
    const clamped = clampZoneCam(next);
    camRef.current = clamped;
    setCam(clamped);
  };

  const smoothPanTo = (next: { x: number; y: number; w: number; h: number }, speed = 3.4) => {
    camTargetRef.current = clampZoneCam(next);
    camSpeedRef.current = speed;
    if (camRafRef.current !== null) return;
    camLastTsRef.current = performance.now();
    const tick = (now: number) => {
      const target = camTargetRef.current;
      if (!target) {
        camRafRef.current = null;
        return;
      }
      // Frame-rate independent exponential smoothing (smooth on 60Hz/120Hz/144Hz, prevents motion sickness)
      const dt = Math.min(0.05, Math.max(0.001, (now - camLastTsRef.current) / 1000));
      camLastTsRef.current = now;
      const k = 1 - Math.exp(-camSpeedRef.current * dt);
      const c = camRef.current;
      const nx = c.x + (target.x - c.x) * k;
      const ny = c.y + (target.y - c.y) * k;
      const nw = c.w + (target.w - c.w) * k;
      const nh = c.h + (target.h - c.h) * k;
      const done =
        Math.abs(target.x - nx) < 0.7 &&
        Math.abs(target.y - ny) < 0.7 &&
        Math.abs(target.w - nw) < 0.7;
      const updated = done ? target : { x: nx, y: ny, w: nw, h: nh };
      camRef.current = updated;
      setCam(updated);
      if (done) {
        camTargetRef.current = null;
        camRafRef.current = null;
      } else {
        camRafRef.current = window.requestAnimationFrame(tick);
      }
    };
    camRafRef.current = window.requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => stopCamAnim();
  }, []);

  // Smoothly glide camera to follow the active turn player without sudden jumps or micro-jiggle!
  useEffect(() => {
    if (viewMode !== 'zone') return;
    const activeNode = NODE_MAP[cur.nodeId];
    const zoneChanged = prevZoneRef.current !== viewingZoneId;
    const turnSwitched = prevPlayerIdxRef.current !== state.currentPlayerIndex;
    prevZoneRef.current = viewingZoneId;
    prevPlayerIdxRef.current = state.currentPlayerIndex;

    if (!activeNode || activeNode.zoneId !== viewingZoneId) {
      if (zoneChanged) setCamImmediate({ x: 0, y: 0, w: ZONE_W, h: ZONE_H });
      return;
    }
    const nw = 1240;
    const nh = nw * (ZONE_H / ZONE_W);
    const goal = { x: activeNode.x - nw / 2, y: activeNode.y - nh / 2, w: nw, h: nh };
    if (zoneChanged) {
      setCamImmediate(goal);
      return;
    }
    // Comfortable dead-zone while walking on the same turn: if hero is already well inside the viewport, avoid micro-panning every tile
    const c = camRef.current;
    const marginX = c.w * 0.28;
    const marginY = c.h * 0.28;
    const insideComfortBox =
      activeNode.x >= c.x + marginX &&
      activeNode.x <= c.x + c.w - marginX &&
      activeNode.y >= c.y + marginY &&
      activeNode.y <= c.y + c.h - marginY;
    if (!turnSwitched && insideComfortBox && Math.abs(c.w - nw) < 80) {
      return;
    }
    // Gentler pan speed when switching between players to eliminate motion sickness
    smoothPanTo(goal, turnSwitched ? 2.6 : 3.4);
  }, [state.currentPlayerIndex, cur.nodeId, viewingZoneId, viewMode]);

  const zoomZone = (factor: number) => {
    stopCamAnim();
    const prev = camRef.current;
    const nw = Math.max(760, Math.min(ZONE_W, prev.w * factor));
    if (Math.abs(nw - prev.w) < 0.5) return;
    const nh = nw * (ZONE_H / ZONE_W);
    const cx = prev.x + prev.w / 2;
    const cy = prev.y + prev.h / 2;
    setCamImmediate({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh });
  };

  const centerOnHuman = () => {
    if (humanZoneId !== viewingZoneId) {
      onSelectZone(humanZoneId);
      return;
    }
    const n = NODE_MAP[human.nodeId];
    if (!n) return;
    const nw = 1100;
    const nh = nw * (ZONE_H / ZONE_W);
    smoothPanTo({ x: n.x - nw / 2, y: n.y - nh / 2, w: nw, h: nh });
  };

  const handleWheel: React.WheelEventHandler<SVGSVGElement> = (e) => {
    if (viewMode !== 'zone') return;
    e.preventDefault();
    zoomZone(e.deltaY > 0 ? 1.12 : 0.88);
  };

  const handleMouseDown: React.MouseEventHandler<SVGSVGElement> = (e) => {
    if (viewMode !== 'zone' || e.button !== 0) return;
    stopCamAnim();
    panRef.current = { active: true, dragged: false, cx: e.clientX, cy: e.clientY, camX: camRef.current.x, camY: camRef.current.y };
    setIsPanning(true);
  };

  const handleMouseMove: React.MouseEventHandler<SVGSVGElement> = (e) => {
    if (!panRef.current.active || !svgRef.current) return;
    const dx = e.clientX - panRef.current.cx;
    const dy = e.clientY - panRef.current.cy;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) panRef.current.dragged = true;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = camRef.current.w / Math.max(1, rect.width);
    const scaleY = camRef.current.h / Math.max(1, rect.height);
    setCamImmediate({ x: panRef.current.camX - dx * scaleX, y: panRef.current.camY - dy * scaleY, w: camRef.current.w, h: camRef.current.h });
  };

  const endPan = () => {
    if (!panRef.current.active) return;
    panRef.current.active = false;
    setIsPanning(false);
    setTimeout(() => { panRef.current.dragged = false; }, 30);
  };

  // Touch pan & 2-finger pinch-to-zoom for iPad / iPhone / Android tablets & phones
  const touchPinchRef = useRef<{ dist: number; w: number; cx: number; cy: number } | null>(null);
  const getTouchDistance = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const handleTouchStart: React.TouchEventHandler<SVGSVGElement> = (e) => {
    if (viewMode !== 'zone') return;
    stopCamAnim();
    if (e.touches.length === 1) {
      touchPinchRef.current = null;
      const t = e.touches[0];
      panRef.current = { active: true, dragged: false, cx: t.clientX, cy: t.clientY, camX: camRef.current.x, camY: camRef.current.y };
      setIsPanning(true);
    } else if (e.touches.length >= 2) {
      panRef.current.active = false;
      const d = getTouchDistance(e.touches[0], e.touches[1]);
      touchPinchRef.current = {
        dist: Math.max(1, d),
        w: camRef.current.w,
        cx: camRef.current.x + camRef.current.w / 2,
        cy: camRef.current.y + camRef.current.h / 2,
      };
    }
  };

  const handleTouchMove: React.TouchEventHandler<SVGSVGElement> = (e) => {
    if (viewMode !== 'zone' || !svgRef.current) return;
    if (e.touches.length >= 2 && touchPinchRef.current) {
      e.preventDefault();
      const d = getTouchDistance(e.touches[0], e.touches[1]);
      const factor = touchPinchRef.current.dist / Math.max(1, d);
      const nw = Math.max(760, Math.min(ZONE_W, touchPinchRef.current.w * factor));
      const nh = nw * (ZONE_H / ZONE_W);
      setCamImmediate({
        x: touchPinchRef.current.cx - nw / 2,
        y: touchPinchRef.current.cy - nh / 2,
        w: nw,
        h: nh,
      });
      panRef.current.dragged = true;
      return;
    }
    if (e.touches.length === 1 && panRef.current.active) {
      const t = e.touches[0];
      const dx = t.clientX - panRef.current.cx;
      const dy = t.clientY - panRef.current.cy;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) panRef.current.dragged = true;
      const rect = svgRef.current.getBoundingClientRect();
      const scaleX = camRef.current.w / Math.max(1, rect.width);
      const scaleY = camRef.current.h / Math.max(1, rect.height);
      setCamImmediate({
        x: panRef.current.camX - dx * scaleX,
        y: panRef.current.camY - dy * scaleY,
        w: camRef.current.w,
        h: camRef.current.h,
      });
    }
  };

  const handleTouchEnd: React.TouchEventHandler<SVGSVGElement> = () => {
    touchPinchRef.current = null;
    endPan();
  };

  // ==================== WORLD MAP VIEW (2600 x 1462) ====================
  if (viewMode === 'world') {
    const playersByZone: Record<string, PlayerState[]> = {};
    state.players.forEach((p) => {
      const zId = NODE_MAP[p.nodeId]?.zoneId ?? 'z_dawn';
      if (!playersByZone[zId]) playersByZone[zId] = [];
      playersByZone[zId].push(p);
    });

    const eventZoneId = state.activeServerEvent ? NODE_MAP[state.activeServerEvent.locationNode]?.zoneId : null;
    const miniZoneId = state.activeMiniEventCity ? NODE_MAP[state.activeMiniEventCity]?.zoneId : null;

    return (
      <>
        <div className="cam-controls">
          <button className="btn btn-sm btn-roll" onClick={() => onChangeViewMode('zone')}>
            🔍 กลับเข้าเขต {ZONE_MAP[humanZoneId].icon} {ZONE_MAP[humanZoneId].name}
          </button>
          <span className="pill" style={{ fontSize: 12 }}>คลิกเลือกเขตเพื่อดูข้อมูล — เขตที่เคยสำรวจแล้วสามารถเข้าไปดูแผนที่ภายในได้</span>
        </div>

        <svg id="board-svg" viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} preserveAspectRatio="xMidYMid meet">
          <rect x="0" y="0" width={WORLD_W} height={WORLD_H} fill="#081426" />
          <image href="/assets/maps/jnz_continent_map.jpg" x="0" y="0" width={WORLD_W} height={WORLD_H} preserveAspectRatio="none" />
          <rect x="0" y="0" width={WORLD_W} height={WORLD_H} fill="rgba(7, 13, 26, 0.16)" pointerEvents="none" />

          {ZONES.map((z) => {
            const isHumanHere = z.id === humanZoneId;
            const isVisited = hasVisitedZone(human, z.id);
            const list = playersByZone[z.id] || [];
            const hasEvent = eventZoneId === z.id;
            const hasMini = miniZoneId === z.id;

            return (
              <g
                key={z.id}
                className="map-node map-node-selectable"
                onClick={() => {
                  if (onWorldZoneClick) {
                    onWorldZoneClick(z.id);
                  } else if (isVisited) {
                    onSelectZone(z.id);
                    onChangeViewMode('zone');
                  }
                }}
              >
                <circle cx={z.wx} cy={z.wy - 8} r="94" fill="transparent" />
                {isHumanHere && (
                  <circle cx={z.wx} cy={z.wy} r="88" fill="rgba(0,240,255,0.14)" stroke="#00F0FF" strokeWidth="4" className="step-ripple" />
                )}
                <ellipse
                  cx={z.wx}
                  cy={z.wy + 26}
                  rx="76"
                  ry="34"
                  fill="rgba(3, 7, 18, 0.72)"
                  stroke={isHumanHere ? '#00F0FF' : isVisited ? z.color : '#64748b'}
                  strokeOpacity={isVisited ? 0.65 : 0.4}
                  strokeWidth={isHumanHere ? 4.5 : 3}
                  pointerEvents="none"
                />
                {isVisited && (
                  <circle
                    cx={z.wx}
                    cy={z.wy + 12}
                    r="72"
                    fill="none"
                    stroke={isHumanHere ? '#00F0FF' : z.color}
                    strokeOpacity="0.58"
                    strokeWidth="3.2"
                    strokeDasharray="16 10 4 10"
                    className="landmark-halo-spin"
                    style={{ transformOrigin: `${z.wx}px ${z.wy + 12}px` }}
                    pointerEvents="none"
                  />
                )}
                <image
                  href={getCityCastleSprite(z.id)}
                  x={z.wx - (z.id === 'z_aetherion' ? 88 : 78)}
                  y={z.wy - (z.id === 'z_aetherion' ? 104 : 92)}
                  width={z.id === 'z_aetherion' ? 176 : 156}
                  height={z.id === 'z_aetherion' ? 176 : 156}
                  className="landmark-emblem"
                  style={{
                    filter: isVisited
                      ? `drop-shadow(0 0 14px ${z.color}) drop-shadow(0 8px 10px rgba(0,0,0,0.92))`
                      : 'grayscale(0.55) brightness(0.76) drop-shadow(0 6px 10px rgba(0,0,0,0.95))',
                  }}
                  pointerEvents="none"
                />

                <rect
                  x={z.wx - 144}
                  y={z.wy + 64}
                  width="288"
                  height="40"
                  rx="16"
                  fill="rgba(7, 13, 26, 0.92)"
                  stroke={isVisited ? z.color : '#64748b'}
                  strokeWidth="2.4"
                />
                <text x={z.wx} y={z.wy + 91} textAnchor="middle" fill={isVisited ? '#f8fafc' : '#cbd5e1'} fontSize="22" fontWeight="700" pointerEvents="none">
                  {z.icon} {z.name}
                </text>

                {hasEvent && state.activeServerEvent && (
                  <g pointerEvents="none">
                    <rect
                      x={z.wx - 126}
                      y={z.wy - 144}
                      width="252"
                      height="36"
                      rx="18"
                      fill="rgba(127, 29, 29, 0.94)"
                      stroke="#FDE047"
                      strokeWidth="2.6"
                      style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.9))' }}
                    />
                    <text x={z.wx} y={z.wy - 119} textAnchor="middle" fill="#FEF08A" fontSize="20" fontWeight="800">
                      {state.activeServerEvent.icon} SERVER EVENT!
                    </text>
                  </g>
                )}
                {!hasEvent && hasMini && (
                  <g pointerEvents="none">
                    <rect
                      x={z.wx - 102}
                      y={z.wy - 142}
                      width="204"
                      height="34"
                      rx="17"
                      fill="rgba(8, 47, 73, 0.94)"
                      stroke="#38BDF8"
                      strokeWidth="2.4"
                      style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.9))' }}
                    />
                    <text x={z.wx} y={z.wy - 119} textAnchor="middle" fill="#E0F2FE" fontSize="19" fontWeight="800">
                      ✨ Mini-Event
                    </text>
                  </g>
                )}

                {(() => {
                  // Merge PvP pairs fighting each other in the same zone into ONE brawl cloud
                  const hiddenWorldIds = new Set<string>();
                  const pvpWorldPartner = new Map<string, PlayerState>();
                  const ab = state.activeBattle && !state.activeBattle.winner ? state.activeBattle : null;
                  list.forEach((p) => {
                    if (hiddenWorldIds.has(p.id) || pvpWorldPartner.has(p.id)) return;
                    let oppId: string | null = null;
                    if (ab && ab.mode === 'pvp') {
                      if (ab.player.id === p.id && ab.enemyPlayerId) oppId = ab.enemyPlayerId;
                      else if (ab.enemyPlayerId === p.id) oppId = ab.player.id;
                    }
                    if (!oppId && p.engagedPvp) oppId = p.engagedPvp.opponentId;
                    if (oppId) {
                      const opp = list.find((x) => x.id === oppId && x.nodeId === p.nodeId);
                      if (opp && !hiddenWorldIds.has(opp.id)) {
                        const primary = opp.id === cur.id ? opp : p;
                        const secondary = primary.id === p.id ? opp : p;
                        pvpWorldPartner.set(primary.id, secondary);
                        hiddenWorldIds.add(secondary.id);
                      }
                    }
                  });
                  const visibleList = list.filter((p) => !hiddenWorldIds.has(p.id));
                  return visibleList.map((p, idx) => {
                    const px = z.wx - ((visibleList.length - 1) * 52) / 2 + idx * 52;
                    const py = z.wy - 96;
                    const glowColor = getHeroByAvatarOrId(p.avatar).color;
                    const partner = pvpWorldPartner.get(p.id);
                    const inBrawl = Boolean(
                      partner ||
                        p.engagedBattle ||
                        p.engagedPvp ||
                        (ab && (ab.player.id === p.id || ab.enemyPlayerId === p.id))
                    );
                    return (
                      <g
                        key={p.id}
                        className="clickable-token"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayerClick(p.id);
                        }}
                      >
                        {inBrawl ? (
                          <g className="brawl-cloud-shake">
                            <image
                              href="/assets/map_nodes/combat_brawl_1.png"
                              x={px - (partner ? 62 : 56)}
                              y={py - (partner ? 62 : 56)}
                              width={partner ? 124 : 112}
                              height={partner ? 124 : 112}
                              className="brawl-frame-1"
                              style={{ filter: `drop-shadow(0 0 10px ${glowColor}) drop-shadow(0 4px 8px rgba(0,0,0,0.9))` }}
                            />
                            <image
                              href="/assets/map_nodes/combat_brawl_2.png"
                              x={px - (partner ? 62 : 56)}
                              y={py - (partner ? 62 : 56)}
                              width={partner ? 124 : 112}
                              height={partner ? 124 : 112}
                              className="brawl-frame-2"
                              style={{ filter: `drop-shadow(0 0 10px #f97316) drop-shadow(0 4px 8px rgba(0,0,0,0.9))` }}
                            />
                          </g>
                        ) : (
                          <image
                            href={getHeroPoseSprite(
                              p.avatar,
                              (p.defeatedCooldown ?? 0) > 0
                                ? 'defeated'
                                : p.id === cur.id && state.stepsLeft > 0
                                ? 'walk'
                                : 'idle'
                            )}
                            x={px - 48}
                            y={py - 48}
                            width="96"
                            height="96"
                            style={{ filter: `drop-shadow(0 0 10px ${glowColor}) drop-shadow(0 3px 6px rgba(0,0,0,0.9))` }}
                          />
                        )}
                      </g>
                    );
                  });
                })()}
              </g>
            );
          })}
        </svg>
      </>
    );
  }

  // ==================== STANDALONE LOCAL ZONE MAP VIEW (1600 x 900) ====================
  const zoneNodes = NODES.filter((n) => n.zoneId === activeZone.id);
  const zoneNodeIds = new Set(zoneNodes.map((n) => n.id));

  const localEdges: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];
  const seenLocal = new Set<string>();
  zoneNodes.forEach((n) => {
    n.neighbors.forEach((nbId) => {
      if (!zoneNodeIds.has(nbId)) return;
      const key = [n.id, nbId].sort().join('--');
      if (seenLocal.has(key)) return;
      seenLocal.add(key);
      const nb = NODE_MAP[nbId];
      localEdges.push({ key, x1: n.x, y1: n.y, x2: nb.x, y2: nb.y });
    });
  });

  const crossZoneNextNodeId =
    cur.isHuman && state.phase === 'STEP_MOVE'
      ? state.validNextSteps.find((id) => NODE_MAP[id] && NODE_MAP[id].zoneId !== activeZone.id) ?? null
      : null;

  const byNode: Record<string, PlayerState[]> = {};
  state.players.forEach((p) => {
    if (!zoneNodeIds.has(p.nodeId)) return;
    if (!byNode[p.nodeId]) byNode[p.nodeId] = [];
    byNode[p.nodeId].push(p);
  });

  const zoneBgUrl = `/assets/maps/zones/${activeZone.id}.jpg`;

  return (
    <>
      <div className="cam-controls">
        <button className="btn btn-sm btn-binder" onClick={() => onChangeViewMode('world')}>
          🗺️ แผนที่โลก
        </button>
        <span className="pill" style={{ borderColor: activeZone.color, color: '#f8fafc', fontWeight: 700 }}>
          {activeZone.icon} {activeZone.name} ({zoneNodes.length} ช่อง)
        </span>
        <button className="btn btn-sm btn-ghost" onClick={() => zoomZone(0.8)} title="ซูมเข้า">➕</button>
        <button className="btn btn-sm btn-ghost" onClick={() => zoomZone(1.25)} title="ซูมออก">➖</button>
        <button className="btn btn-sm btn-ghost" onClick={centerOnHuman} title="โฟกัสตัวละคร">🎯</button>
        <button className="btn btn-sm btn-ghost" onClick={() => smoothPanTo({ x: 0, y: 0, w: ZONE_W, h: ZONE_H })} title="ดูทั้งเขต">🔲</button>
      </div>

      {crossZoneNextNodeId && (
        <div className="cross-zone-cta">
          <button className="btn btn-roll" onClick={() => onNodeClick(crossZoneNextNodeId)}>
            🚪 ก้าวข้ามเขตเข้าสู่ {ZONE_MAP[NODE_MAP[crossZoneNextNodeId].zoneId].icon}{' '}
            {ZONE_MAP[NODE_MAP[crossZoneNextNodeId].zoneId].name}!
          </button>
        </div>
      )}

      <svg
        ref={svgRef}
        id="board-svg"
        className={isPanning ? 'panning' : ''}
        viewBox={`${cam.x} ${cam.y} ${cam.w} ${cam.h}`}
        preserveAspectRatio="xMidYMid meet"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={endPan}
        onMouseLeave={endPan}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{ touchAction: 'none' }}
      >
        <rect x="-120" y="-120" width={ZONE_W + 240} height={ZONE_H + 240} fill="#081426" />
        <g key={activeZone.id} className="zone-scene-fade">
        {/* Dedicated Standalone Zone Map Artwork (1600x900) */}
        <image href={zoneBgUrl} x="0" y="0" width={ZONE_W} height={ZONE_H} preserveAspectRatio="none" />
        <rect x="0" y="0" width={ZONE_W} height={ZONE_H} fill="rgba(9, 15, 29, 0.24)" pointerEvents="none" />
        <rect
          x="5"
          y="5"
          width={ZONE_W - 10}
          height={ZONE_H - 10}
          rx="14"
          fill="none"
          stroke={activeZone.color}
          strokeOpacity="0.6"
          strokeWidth="4"
          pointerEvents="none"
        />

        {/* Local Road Connections */}
        {localEdges.map((e) => (
          <line key={e.key} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} className="map-edge" />
        ))}

        {/* Glowing Animated Path Beams to Valid Next Steps (drawn from ACTIVE player cur.nodeId so P1 & P2 see identical lines!) */}
        {cur.isHuman &&
          state.phase === 'STEP_MOVE' &&
          zoneNodeIds.has(cur.nodeId) &&
          state.validNextSteps.map((nextId) => {
            if (!zoneNodeIds.has(nextId)) return null;
            const fromNode = NODE_MAP[cur.nodeId];
            const toNode = NODE_MAP[nextId];
            return (
              <g key={`beam-${nextId}`} pointerEvents="none">
                <line x1={fromNode.x} y1={fromNode.y} x2={toNode.x} y2={toNode.y} stroke="#00F0FF" strokeOpacity="0.3" strokeWidth="13" strokeLinecap="round" />
                <line x1={fromNode.x} y1={fromNode.y} x2={toNode.x} y2={toNode.y} className="next-step-beam" />
              </g>
            );
          })}

        {/* Local Zone Nodes (Road Nodes rendered underneath Landmarks so nameplates never get covered!) */}
        {zoneNodes
          .slice()
          .sort((a, b) => (a.kind === 'road' ? 0 : 1) - (b.kind === 'road' ? 0 : 1))
          .map((n) => {
          const isNextStep = cur.isHuman && state.phase === 'STEP_MOVE' && state.validNextSteps.includes(n.id);
          const reachInfo = showReachableGuide && cur.isHuman && state.phase === 'STEP_MOVE' ? reachablePaths[n.id] : undefined;
          const isFurtherReachable = Boolean(reachInfo && reachInfo.dist >= 2);
          const isCity = n.kind === 'city';
          const isCapital = Boolean(n.isCapital);
          const isRoad = n.kind === 'road';
          const isBorder = n.kind === 'border';
          const r = isCapital ? 46 : isCity ? 40 : isBorder ? 33 : isRoad ? 16 : 30;

          const handleClick = () => {
            if (panRef.current.dragged) return;
            if (isBorder && n.leadsToZone && !isNextStep && !isFurtherReachable) {
              if (crossZoneNextNodeId && NODE_MAP[crossZoneNextNodeId].zoneId === n.leadsToZone) {
                onNodeClick(crossZoneNextNodeId);
                return;
              }
              onSelectZone(n.leadsToZone);
              return;
            }
            onNodeClick(n.id);
          };

          return (
            <g key={n.id} className={`map-node ${isNextStep || isFurtherReachable || isBorder ? 'map-node-selectable' : ''}`} onClick={handleClick}>
              {isFurtherReachable && reachInfo && (
                <g pointerEvents="none">
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={isRoad ? 18 : r + 10}
                    fill="rgba(16, 185, 129, 0.14)"
                    stroke="#34D399"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                    className="reachable-guide-ring"
                  />
                  <g transform={`translate(${n.x + (isRoad ? 13 : r * 0.72)}, ${n.y - (isRoad ? 13 : r * 0.65)})`}>
                    <circle cx={0} cy={0} r={9.5} fill="#064e3b" stroke="#34D399" strokeWidth="1.6" />
                    <text x={0} y={3.5} textAnchor="middle" fill="#a7f3d0" fontSize="10.5" fontWeight="800">
                      {reachInfo.dist}
                    </text>
                  </g>
                </g>
              )}
              {isNextStep && (
                <g pointerEvents="none">
                  <circle cx={n.x} cy={n.y} r={r + 18} fill="rgba(0, 240, 255, 0.14)" stroke="#00F0FF" strokeWidth="2.5" className="step-ripple" />
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={r + 10}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2.6"
                    strokeDasharray="8 6"
                    className="step-reticle"
                    style={{ transformOrigin: `${n.x}px ${n.y}px` }}
                  />
                  <polygon
                    points={`${n.x},${n.y - r - 12} ${n.x - 9},${n.y - r - 25} ${n.x + 9},${n.y - r - 25}`}
                    fill="#FEF08A"
                    stroke="#F59E0B"
                    strokeWidth="1.6"
                    className="step-pointer"
                  />
                </g>
              )}

              {isRoad ? (
                <>
                  <circle cx={n.x} cy={n.y} r={19} fill="transparent" />
                  {/* Soft Golden-Yellow Aura */}
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={isNextStep ? 16 : 12.5}
                    fill={isNextStep ? 'rgba(0, 240, 255, 0.24)' : 'rgba(250, 204, 21, 0.22)'}
                    stroke={isNextStep ? '#00F0FF' : '#FDE047'}
                    strokeOpacity={isNextStep ? 0.9 : 0.55}
                    strokeWidth={1.2}
                    pointerEvents="none"
                  />
                  {/* Carved Obsidian Medallion Base */}
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={isNextStep ? 11.5 : 9}
                    fill={isNextStep ? '#0c243c' : '#1a1508'}
                    stroke={isNextStep ? '#FEF08A' : '#FACC15'}
                    strokeWidth={isNextStep ? 2.6 : 2}
                    style={{
                      filter: isNextStep
                        ? 'drop-shadow(0 0 10px #00F0FF)'
                        : 'drop-shadow(0 0 5px rgba(250, 204, 21, 0.75)) drop-shadow(0 2px 3px rgba(0,0,0,0.9))',
                    }}
                    className={`node-circle ${isNextStep ? 'node-reachable' : ''}`}
                  />
                  {/* Inner Golden-Yellow Rune Diamond Gem */}
                  <polygon
                    points={
                      isNextStep
                        ? `${n.x},${n.y - 6.5} ${n.x + 6.5},${n.y} ${n.x},${n.y + 6.5} ${n.x - 6.5},${n.y}`
                        : `${n.x},${n.y - 4.8} ${n.x + 4.8},${n.y} ${n.x},${n.y + 4.8} ${n.x - 4.8},${n.y}`
                    }
                    fill={isNextStep ? '#FEF08A' : '#FACC15'}
                    stroke="#FFFBEB"
                    strokeOpacity="0.65"
                    strokeWidth="0.7"
                    pointerEvents="none"
                  />
                  <circle cx={n.x} cy={n.y} r={isNextStep ? 2 : 1.5} fill="#ffffff" fillOpacity="0.92" pointerEvents="none" />
                  {(() => {
                    const npcMark = state.roadNpcMarkers?.find((m) => m.nodeId === n.id);
                    if (!npcMark) return null;
                    return (
                      <g pointerEvents="none">
                        <circle
                          cx={n.x}
                          cy={n.y - 20}
                          r={13}
                          fill="rgba(88, 28, 135, 0.94)"
                          stroke="#facc15"
                          strokeWidth="2.2"
                          style={{ filter: 'drop-shadow(0 0 10px rgba(250,204,21,0.95))' }}
                        />
                        <text
                          x={n.x}
                          y={n.y - 15}
                          textAnchor="middle"
                          fontSize="15"
                          fontWeight="900"
                          fill="#fef08a"
                        >
                          ?
                        </text>
                      </g>
                    );
                  })()}
                </>
              ) : (() => {
                const isBossHere =
                  state.activeServerEvent?.locationNode === n.id &&
                  state.activeServerEvent.bossHp > 0;
                const customLandmark = getSpecialLandmarkSprite(n.id);
                const isCustomSpecial = Boolean(customLandmark) && !isCity && !isBorder && !isBossHere;
                const iconSize = isCapital ? 124 : isCity ? 108 : isCustomSpecial ? 78 : isBorder ? 66 : 60;
                const haloR = isCapital ? 50 : isCity ? 44 : isCustomSpecial ? 35 : isBorder ? 32 : 29;
                const targetZoneColor = isBorder && n.leadsToZone ? ZONE_MAP[n.leadsToZone]?.color : undefined;
                const nodeGlow =
                  isNextStep
                    ? '#00F0FF'
                    : isBossHere
                    ? '#EF4444'
                    : isCapital
                    ? '#F59E0B'
                    : targetZoneColor ||
                      n.color ||
                      (n.kind === 'event'
                        ? '#EF4444'
                        : n.kind === 'warp'
                        ? '#38BDF8'
                        : n.kind === 'treasure'
                        ? '#F59E0B'
                        : n.kind === 'monster'
                        ? '#F87171'
                        : '#C084FC');
                const spriteHref = isBossHere
                  ? MAP_SPRITES.boss
                  : isCity
                  ? getCityCastleSprite(n.id || n.zoneId)
                  : customLandmark
                  ? customLandmark
                  : n.kind === 'church'
                  ? MAP_SPRITES.church
                  : n.kind === 'border'
                  ? MAP_SPRITES.border
                  : n.kind === 'monster'
                  ? MAP_SPRITES.boss
                  : n.kind === 'treasure'
                  ? MAP_SPRITES.treasure
                  : n.kind === 'mystery'
                  ? MAP_SPRITES.mystery
                  : n.kind === 'warp'
                  ? MAP_SPRITES.warp
                  : MAP_SPRITES.event;
                const pillWidth = Math.max(112, Math.min(194, n.name.length * 7.2 + 22));
                const imgY = isCity ? n.y - iconSize * 0.62 : isCustomSpecial ? n.y - iconSize * 0.56 : n.y - iconSize / 2 - 4;
                const defaultPillY = isCity ? n.y + iconSize * 0.36 : isCustomSpecial ? n.y + iconSize * 0.4 : n.y + iconSize / 2 - 1;
                const hasNodeBelow = zoneNodes.some(
                  (other) =>
                    other.id !== n.id &&
                    Math.abs(other.x - n.x) < pillWidth * 0.55 + 16 &&
                    other.y > n.y + 8 &&
                    other.y < defaultPillY + 34
                );
                const hasNodeAbove = zoneNodes.some(
                  (other) =>
                    other.id !== n.id &&
                    Math.abs(other.x - n.x) < pillWidth * 0.55 + 16 &&
                    other.y < n.y - 8 &&
                    other.y > imgY - 36
                );
                const placeLabelAbove = hasNodeBelow && !hasNodeAbove && imgY > 36;
                const pillY = placeLabelAbove ? imgY - 23 : defaultPillY;
                return (
                  <>
                    <circle cx={n.x} cy={n.y} r={r} fill="transparent" />
                    {/* Grounded Shadow & Ornate Isometric Pedestal Halo */}
                    <ellipse
                      cx={n.x}
                      cy={isCity ? n.y + 18 : isCustomSpecial ? n.y + 16 : n.y + iconSize * 0.24}
                      rx={haloR * 1.05}
                      ry={haloR * 0.44}
                      fill="rgba(3, 7, 18, 0.72)"
                      stroke={nodeGlow}
                      strokeOpacity="0.48"
                      strokeWidth={isCapital ? 2 : 1.4}
                      pointerEvents="none"
                    />
                    {!isCity && !isCustomSpecial && (
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={haloR + 4}
                        fill="none"
                        stroke={nodeGlow}
                        strokeOpacity="0.68"
                        strokeWidth={1.6}
                        strokeDasharray="7 5"
                        className="landmark-halo-spin"
                        style={{ transformOrigin: `${n.x}px ${n.y}px` }}
                        pointerEvents="none"
                      />
                    )}
                    <image
                      href={spriteHref}
                      x={n.x - iconSize / 2}
                      y={imgY}
                      width={iconSize}
                      height={iconSize}
                      className="landmark-emblem"
                      style={{ filter: `drop-shadow(0 0 12px ${nodeGlow}) drop-shadow(0 6px 8px rgba(0,0,0,0.92))` }}
                      pointerEvents="none"
                    />

                    <rect
                      x={n.x - pillWidth / 2}
                      y={pillY}
                      width={pillWidth}
                      height="21"
                      rx="10.5"
                      fill="rgba(6, 11, 24, 0.92)"
                      stroke={nodeGlow}
                      strokeOpacity={isCity || isBorder ? 0.92 : 0.68}
                      strokeWidth={isCapital ? 1.8 : 1.3}
                      pointerEvents="none"
                    />
                    <text x={n.x} y={pillY + 14.5} className="node-label" fontSize="12">
                      {n.name}
                    </text>
                    {n.id === 'obsidian' && state.demonKing?.revealedTrueForm && state.demonKing.bossHp > 0 && (
                      <g pointerEvents="none">
                        <rect
                          x={n.x - 68}
                          y={imgY - 26}
                          width="136"
                          height="22"
                          rx="11"
                          fill="rgba(127, 29, 29, 0.94)"
                          stroke="#ef4444"
                          strokeWidth="1.8"
                          style={{ filter: 'drop-shadow(0 0 10px rgba(239,68,68,0.9))' }}
                        />
                        <text x={n.x} y={imgY - 11} textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#fef08a">
                          👹 วิหารจอมมาร ({state.demonKing.bossHp} HP)
                        </text>
                      </g>
                    )}
                  </>
                );
              })()}

              {state.activeServerEvent?.locationNode === n.id && (
                <g pointerEvents="none">
                  <rect
                    x={n.x - 74}
                    y={n.y - r - 44}
                    width="148"
                    height="24"
                    rx="12"
                    fill="rgba(127, 29, 29, 0.94)"
                    stroke="#FDE047"
                    strokeWidth="1.8"
                    style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.9))' }}
                  />
                  <text x={n.x} y={n.y - r - 28} textAnchor="middle" fill="#FEF08A" fontSize="13" fontWeight="800">
                    {state.activeServerEvent.icon} SERVER EVENT!
                  </text>
                </g>
              )}
              {state.activeMiniEventCity === n.id && n.miniEvent && (
                <g pointerEvents="none">
                  <rect
                    x={n.x - 86}
                    y={n.y - r - 44}
                    width="172"
                    height="24"
                    rx="12"
                    fill="rgba(8, 47, 73, 0.94)"
                    stroke="#38BDF8"
                    strokeWidth="1.6"
                    style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.9))' }}
                  />
                  <text x={n.x} y={n.y - r - 28} textAnchor="middle" fill="#E0F2FE" fontSize="12.5" fontWeight="800">
                    ✨ {n.miniEvent.name}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Smoothly Gliding Player Tokens (merge PvP fighters on the same node into ONE shared brawl cloud!) */}
        {(() => {
          const zonePlayers = state.players.filter((p) => zoneNodeIds.has(p.nodeId));
          const hiddenPvpSecondaryIds = new Set<string>();
          const pvpPartnerById = new Map<string, PlayerState>();
          const liveAb = state.activeBattle && !state.activeBattle.winner ? state.activeBattle : null;

          zonePlayers.forEach((p) => {
            if (hiddenPvpSecondaryIds.has(p.id) || pvpPartnerById.has(p.id)) return;
            let oppId: string | null = null;
            if (liveAb && liveAb.mode === 'pvp') {
              if (liveAb.player.id === p.id && liveAb.enemyPlayerId) oppId = liveAb.enemyPlayerId;
              else if (liveAb.enemyPlayerId === p.id) oppId = liveAb.player.id;
            }
            if (!oppId && p.engagedPvp) oppId = p.engagedPvp.opponentId;
            if (oppId) {
              const opp = zonePlayers.find((x) => x.id === oppId && x.nodeId === p.nodeId);
              if (opp && !hiddenPvpSecondaryIds.has(opp.id)) {
                const primary = opp.id === cur.id ? opp : p;
                const secondary = primary.id === p.id ? opp : p;
                pvpPartnerById.set(primary.id, secondary);
                hiddenPvpSecondaryIds.add(secondary.id);
              }
            }
          });

          return zonePlayers
            .filter((p) => !hiddenPvpSecondaryIds.has(p.id))
            .slice()
            .sort((a, b) => (a.isHuman ? 1 : b.isHuman ? -1 : a.id === cur.id ? 1 : b.id === cur.id ? -1 : 0))
            .map((p) => {
            const node = NODE_MAP[p.nodeId];
            if (!node) return null;
            const ordered = (byNode[p.nodeId] ?? [p])
              .filter((x) => !hiddenPvpSecondaryIds.has(x.id))
              .slice()
              .sort((a, b) => (a.isHuman ? 1 : 0) - (b.isHuman ? 1 : 0));
            const idx = Math.max(0, ordered.findIndex((x) => x.id === p.id));
            const slots: { dx: number; dy: number }[] =
              ordered.length === 1
                ? [{ dx: 0, dy: 0 }]
                : ordered.length === 2
                ? [
                    { dx: -48, dy: -4 },
                    { dx: 48, dy: -4 },
                  ]
                : ordered.length === 3
                ? [
                    { dx: -50, dy: -32 },
                    { dx: 50, dy: -32 },
                    { dx: 0, dy: 22 },
                  ]
                : [
                    { dx: -52, dy: -38 },
                    { dx: 52, dy: -38 },
                    { dx: -52, dy: 22 },
                    { dx: 52, dy: 22 },
                  ];
            const slot = slots[idx] ?? { dx: (idx - 1) * 46, dy: 0 };
            const tx = node.x + slot.dx;
            const ty = node.y + slot.dy - (node.kind === 'city' ? 42 : 36);
            const partner = pvpPartnerById.get(p.id);
            const isActiveTurn = p.id === cur.id || partner?.id === cur.id;
            const imgSize = partner ? 132 : isActiveTurn ? 128 : 84;
            const glowColor = getHeroByAvatarOrId(p.avatar).color;
            const isHumanStepping = cur.isHuman && state.phase === 'STEP_MOVE';
            const inBrawl = Boolean(
              partner ||
                p.engagedBattle ||
                p.engagedPvp ||
                (liveAb && (liveAb.player.id === p.id || liveAb.enemyPlayerId === p.id))
            );

            return (
              <g
                key={`${activeZone.id}-${p.id}`}
                className="player-token clickable-token"
                style={{
                  transform: `translate(${tx}px, ${ty}px)`,
                  transition: 'transform 0.42s cubic-bezier(0.25, 0.85, 0.35, 1)',
                  pointerEvents: isHumanStepping ? 'none' : 'auto',
                  ['--hero-glow' as string]: glowColor,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (panRef.current.dragged) return;
                  if (isHumanStepping) {
                    onNodeClick(p.nodeId);
                    return;
                  }
                  onPlayerClick(p.id);
                }}
              >
                {inBrawl ? (
                  <g>
                    <ellipse
                      cx={0}
                      cy={imgSize * 0.42}
                      rx={partner ? 52 : 44}
                      ry={partner ? 18 : 15}
                      fill="rgba(239, 68, 68, 0.3)"
                      stroke="#ef4444"
                      strokeWidth="2.8"
                      strokeDasharray="6 4"
                      className="token-combat-ring"
                      pointerEvents="none"
                    />
                    <g className="brawl-cloud-shake token-sprite-glow">
                      <image
                        href="/assets/map_nodes/combat_brawl_1.png"
                        x={-(imgSize * 1.24) / 2}
                        y={-(imgSize * 1.24) / 2 - 4}
                        width={imgSize * 1.24}
                        height={imgSize * 1.24}
                        className="brawl-frame-1"
                        style={{
                          filter: `drop-shadow(0 0 10px ${glowColor}) drop-shadow(0 5px 8px rgba(0,0,0,0.9))`,
                        }}
                      />
                      <image
                        href="/assets/map_nodes/combat_brawl_2.png"
                        x={-(imgSize * 1.24) / 2}
                        y={-(imgSize * 1.24) / 2 - 4}
                        width={imgSize * 1.24}
                        height={imgSize * 1.24}
                        className="brawl-frame-2"
                        style={{
                          filter: `drop-shadow(0 0 10px #f97316) drop-shadow(0 5px 8px rgba(0,0,0,0.9))`,
                        }}
                      />
                    </g>
                  </g>
                ) : (
                  <g className="token-sprite-glow">
                    {isActiveTurn && (
                      <ellipse
                        cx={0}
                        cy={imgSize * 0.4}
                        rx={36}
                        ry={12}
                        fill={`${glowColor}2e`}
                        stroke={glowColor}
                        strokeWidth="2.6"
                        className="token-turn-halo"
                        pointerEvents="none"
                      />
                    )}
                    <image
                      href={getHeroPoseSprite(
                        p.avatar,
                        (p.defeatedCooldown ?? 0) > 0
                          ? 'defeated'
                          : isActiveTurn && state.stepsLeft > 0
                          ? 'walk'
                          : 'idle'
                      )}
                      x={-imgSize / 2}
                      y={-imgSize / 2}
                      width={imgSize}
                      height={imgSize}
                      className={
                        (p.defeatedCooldown ?? 0) > 0
                          ? ''
                          : isActiveTurn && state.stepsLeft > 0
                          ? 'token-walking'
                          : 'token-idle'
                      }
                      style={{
                        filter: isActiveTurn
                          ? `drop-shadow(0 0 9px ${glowColor}) drop-shadow(0 4px 6px rgba(0,0,0,0.92))`
                          : `drop-shadow(0 0 5px ${glowColor}) drop-shadow(0 3px 4px rgba(0,0,0,0.85))`,
                      }}
                    />
                  </g>
                )}
                {(partner || p.isHuman || isActiveTurn || (p.defeatedCooldown ?? 0) > 0) && (() => {
                  const displayName = p.isHuman ? p.name : p.name.split(' ')[0];
                  const partnerName = partner ? (partner.isHuman ? partner.name : partner.name.split(' ')[0]) : '';
                  const pillText = partner
                    ? `⚔️ ${displayName} vs ${partnerName}`
                    : (p.defeatedCooldown ?? 0) > 0
                    ? `🏳️ ${displayName} (${p.defeatedCooldown}T)`
                    : isActiveTurn
                    ? `▼ ${displayName}`
                    : displayName;
                  const pillW = Math.max(66, Math.min(210, pillText.length * 7.6 + 22));
                  return (
                    <g pointerEvents="none">
                      <rect
                        x={-pillW / 2}
                        y={-imgSize / 2 - 22}
                        width={pillW}
                        height="20"
                        rx="10"
                        fill={partner ? 'rgba(127, 29, 29, 0.96)' : isActiveTurn ? 'rgba(7, 13, 26, 0.96)' : 'rgba(7, 13, 26, 0.85)'}
                        stroke={partner ? '#ef4444' : glowColor}
                        strokeWidth={partner || isActiveTurn ? '2' : '1.4'}
                      />
                      <text
                        x={0}
                        y={-imgSize / 2 - 8.5}
                        textAnchor="middle"
                        fill={partner || isActiveTurn ? '#fef08a' : glowColor}
                        fontSize={partner || isActiveTurn ? '11.5' : '10.5'}
                        fontWeight="800"
                      >
                        {pillText}
                      </text>
                    </g>
                  );
                })()}
              </g>
            );
          });
        })()}
        </g>
      </svg>
    </>
  );
};
