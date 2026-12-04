// Giao diện bản máy cầm tay (Powkiddy X35H, ROCKNIX…): toàn bộ menu, cửa hàng, hộp thoại và phim
// được vẽ thẳng lên canvas với chữ to, điều khiển hoàn toàn bằng tay cầm. Logic game dùng chung với UI.
import { UI } from '../ui.js';
import {
  WEAPONS, WEAPON_ORDER, CAMPAIGN_NIGHTS, ACT_LENGTH, ACT_NAMES, STAGE_LENGTH, MAX_SQUAD, barricadeMax, actFor, stageFor,
  DIFFICULTIES, DIFF_ORDER, diffOf, mateLevel, MATE_XP, CAMP_INCOME, DAY_HOURS, isBossNight, GRENADE,
} from '../config.js';
import { SURVIVORS, GAMEOVER_LINES, storyFor } from '../story.js';
import { setMet } from '../cine.js';
import { L, getLang, whoLabel } from '../i18n.js';
import { loadGame, saveGame } from '../save.js';
import { sfx, initAudio } from '../audio.js';
import { weaponIconCanvas, characterPortraitCanvas, heroPortraitCanvas } from '../render.js';
import { makePage, drawPage, navigate, focused, keyOf, ensureFocus, scrollToFocus, layout } from './page.js';
import { C, DF, BF, font, plain, wrap, rr, panel, hints, badge, tri } from './draw.js';
import { pixelState } from '../pixel.js';
const W = 960, H = 540;

export class HandheldUI extends UI {
  constructor(root, game) {
    super(root, game);
    this.handheld = true;
    // máy cầm tay chỉ dùng đồ hoạ pixel (bản vector quá nặng cho chip ARM)
    this.settings.pixel = true;
    pixelState.on = true;
  }

  bindDom() { /* không có HTML: tay cầm do PadInput gửi tới nav/press/back */ }
  updateHud() {}

  // ---------- quản lý trang ----------
  setPage(p, keepFocus = true) {
    const old = this.page;
    if (keepFocus && old && old.id === p.id) { p.focusKey = old.focusKey; p.scroll = old.scroll; }
    this.page = p;
    this.pageDirty = true;
  }

  modal(p) {
    if (typeof p === 'string') { // phòng khi logic chung gửi HTML: hiện thành chữ thường
      p = this.modalPage$({ blocks: [{ t: 'p', text: plain(p), color: C.text }], footer: [{ label: L('Tiếp tục', 'Continue'), act: 'closeModal', primary: true }] });
    }
    this.modalPage = p;
    this.pageDirty = true;
  }

  closeModal() {
    this.modalPage = null;
    if (this.modalQueue?.length) this.modal(this.modalQueue.shift());
  }

  // trang hộp thoại ở giữa màn hình
  modalPage$(o) {
    return makePage({ x: 110, y: 40, w: 740, h: 460, ...o });
  }

  active() { return this.modalPage || this.page; }

  // ---------- tay cầm ----------
  nav(dir) {
    if (this.cut) return;
    const p = this.active();
    if (!p) return;
    if (p.laid && navigate(p, dir)) { sfx.typeTick && sfx.typeTick(); return; }
    const cur = p.laid ? focused(p) : null;
    if (cur && cur.t === 'step' && (dir === 'left' || dir === 'right')) this.act('hour', `${cur.stepKey}:${dir === 'left' ? '-' : '+'}`);
  }

  press() {
    initAudio();
    if (this.cut) { this.advanceCut(); return; }
    const p = this.active();
    if (!p || !p.laid) return;
    const b = focused(p);
    if (!b) return;
    if (b.t === 'step') { this.act('hour', `${b.stepKey}:+`); return; }
    if (b.disabled) { sfx.deny(); return; }
    this.act(b.act, b.arg);
  }

  back() {
    if (this.cut) return;
    if (this.modalPage) {
      const close = this.modalPage.footer.find((b) => b.act === 'closeModal') || this.modalPage.blocks.find((b) => b.act === 'closeModal');
      if (close) this.act('closeModal');
      return;
    }
    if (this.game.state === 'paused') { this.game.resume(); return; }
    if (this.page && this.page.backAct) this.act(this.page.backAct);
  }

  tab(step) {
    const p = this.page;
    if (!p || !p.tabs || this.modalPage) return;
    const ids = p.tabs.map((t) => t.id);
    const i = (ids.indexOf(this.hhTab) + step + ids.length) % ids.length;
    this.setTab(ids[i]);
  }

  setTab(id) {
    this.hhTab = id;
    if (id !== 'plan') this.shopTab = id;
    sfx.click();
    this.renderDay(true);
  }

  // Start: lối tắt cho nút chính của màn hình (vd. bắt đầu đêm)
  start() {
    if (this.cut) { this.finishCut(); return; }
    if (this.modalPage) { this.press(); return; }
    const p = this.page;
    if (p && p.startAct) {
      const b = [...p.blocks, ...p.footer].find((x) => x.act === p.startAct);
      if (b && !b.disabled) this.act(b.act, b.arg);
      else sfx.deny();
    }
  }

  act(a, arg, el) {
    if (a === 'exit') { // Powerboat đóng game bằng window.close()
      window.close();
      return;
    }
    super.act(a, arg, el);
    if (a === 'toggle') this.refresh();
  }

  refresh() {
    const s = this.game.state;
    if (s === 'paused') this.showPause();
    else if (this.page && this.page.id === 'menu') this.showMenu();
  }

  // ---------- menu ----------
  toggleItem(key) {
    const labels = { sound: L('Âm thanh', 'Sound'), music: L('Nhạc nền', 'Music'), shake: L('Rung màn hình', 'Screen shake'), hq: L('Đồ hoạ chi tiết', 'Detailed graphics'), pixel: L('Đồ hoạ pixel', 'Pixel art') };
    const on = this.settings[key];
    return { t: 'btn', label: labels[key], right: on ? L('BẬT', 'ON') : L('TẮT', 'OFF'), rightColor: on ? C.green : C.faint, act: 'toggle', arg: key };
  }

  showMenu() {
    this.cut = null;
    this.modalPage = null;
    const save = loadGame();
    const blocks = [];
    if (save) {
      const stg = stageFor(save.night);
      const sub = save.night > CAMPAIGN_NIGHTS && !save.endless ? L('Đã thắng chiến dịch', 'Campaign won')
        : save.endless ? L(`Đêm ${save.night} (vô tận)`, `Night ${save.night} (endless)`)
        : L(`Màn ${stg} · Đêm ${save.night - (stg - 1) * STAGE_LENGTH} · ${diffOf(save).name}`, `Stage ${stg} · Night ${save.night - (stg - 1) * STAGE_LENGTH} · ${diffOf(save).name}`);
      blocks.push({ t: 'btn', label: L('Tiếp tục', 'Continue'), sub, act: 'continue', primary: true });
    }
    blocks.push({ t: 'btn', label: L('Chiến dịch mới', 'New campaign'), act: 'new', primary: !save });
    blocks.push({ t: 'btn', label: L('Hướng dẫn', 'How to play'), act: 'help' });
    blocks.push({ t: 'btn', label: L('Ngôn ngữ', 'Language'), right: getLang() === 'vi' ? 'Tiếng Việt' : 'English', act: 'lang', arg: getLang() === 'vi' ? 'en' : 'vi' });
    blocks.push(this.toggleItem('sound'), this.toggleItem('music'), this.toggleItem('shake'));
    blocks.push({ t: 'btn', label: L('Thoát game', 'Quit game'), act: 'exit' });
    this.setPage(makePage({ id: 'menu', x: 28, y: 196, w: 440, h: 336, blocks }));
  }

  showHelp() {
    const pad = [
      [L('Cần analog / D-pad', 'Stick / D-pad'), L('ngắm (đẩy nhẹ để ngắm chậm, chính xác)', 'aim (push gently for slow, precise aim)')],
      ['A / R1', L('bắn, giữ để bắn liên tục', 'shoot, hold for automatic fire')],
      ['X', L('nạp đạn', 'reload')],
      ['Y / R2 · L2', L('súng tiếp theo · súng trước', 'next weapon · previous weapon')],
      ['L1', L('ném lựu đạn', 'throw a grenade')],
      ['Start', L('tạm dừng · bỏ qua phim', 'pause · skip cutscene')],
      [L('Menu', 'Menus'), L('D-pad chọn, A bấm, B quay lại, L1/R1 đổi tab', 'D-pad to move, A to select, B to go back, L1/R1 to switch tabs')],
      ['Select + Start', L('thoát game', 'quit the game')],
    ];
    const blocks = [
      { t: 'card', canvas: heroPortraitCanvas(), size: 110, sub: L('Nhân vật chính', 'The hero'), title: L('Hoàn · kỹ sư IT của đài phát thanh', "Hoan · the radio station's IT engineer"), text: L('Chừng nào radio còn phát, chừng đó Hoàn còn chiến đấu.', 'As long as the radio keeps broadcasting, Hoan keeps fighting.') },
      { t: 'h', text: L('Ban đêm', 'Night'), size: 26 },
      { t: 'p', text: L('Zombie kéo đến từ bên phải để phá hàng rào. Bắn vào đầu gây x2,5 sát thương và được thêm tiền. Hạ liên tiếp nhanh được thưởng.', 'Zombies come from the right to tear down your barricade. Headshots deal x2.5 damage and pay more. Quick kill streaks earn bonus cash.') },
      { t: 'h', text: L('Ban ngày', 'Day'), size: 26 },
      { t: 'p', text: L(`Chia ${DAY_HOURS} giờ cho sửa rào, lục lọi tiền và đạn, hoặc tìm người sống sót. Chỉ 4 người đứng được trên rào, người còn lại ở trại kiếm thêm tiền. Sang chương mới, đồng đội và công trình phòng thủ đều làm lại từ đầu.`, `Split ${DAY_HOURS} hours between repairing the barricade, scavenging for cash and ammo, or searching for survivors. Only 4 people fit on the barricade; the rest stay in camp and earn cash. In a new chapter, companions and defenses start over.`) },
      { t: 'h', text: L('Tay cầm', 'Controls'), size: 26 },
      ...pad.map(([k, v]) => ({ t: 'p', text: `${k}: ${v}`, color: C.text })),
      { t: 'btn', label: L('Quay lại', 'Back'), act: 'menu', primary: true },
    ];
    this.setPage(makePage({ id: 'help', x: 60, y: 24, w: 840, h: 470, blocks, backAct: 'menu', startTop: true }));
  }

  chooseDifficulty() {
    this.modal(this.modalPage$({
      blocks: [
        { t: 'eyebrow', text: L('Chiến dịch mới', 'New campaign') },
        { t: 'h', text: L('Chọn độ khó', 'Choose difficulty') },
        ...DIFF_ORDER.map((k) => ({ t: 'btn', label: DIFFICULTIES[k].name + (k === 'normal' ? L(' · đề xuất', ' · recommended') : ''), sub: DIFFICULTIES[k].desc, act: 'diff', arg: k, primary: k === 'normal' })),
      ],
      footer: [{ label: L('Huỷ', 'Cancel'), act: 'closeModal' }],
    }));
  }

  confirmNew() {
    this.modal(this.modalPage$({
      y: 120, h: 300,
      blocks: [
        { t: 'h', text: L('Bắt đầu lại?', 'Start over?') },
        { t: 'p', text: L('Tiến trình hiện tại sẽ bị xoá và bạn bắt đầu lại từ đêm 1.', 'Your current progress will be erased and you will start again from night 1.') },
      ],
      footer: [{ label: L('Huỷ', 'Cancel'), act: 'closeModal' }, { label: L('Bắt đầu lại', 'Start over'), act: 'new', arg: 'confirm', primary: true }],
    }));
  }

  // ---------- phim ----------
  playCutscene(lines, done, chapter = '', demo = false) {
    if (demo) this.game.state = 'cutscene';
    lines = storyFor(lines, this.game.data?.met || []);
    setMet(this.game.data?.met || []);
    this.modalPage = null;
    this.page = null;
    this.cut = { lines, i: 0, done, chars: 0, chapter };
    this.showCutLine();
  }

  showCutLine() {
    const c = this.cut;
    const line = c.lines[c.i];
    if (line.shot) this.game.setShot(line.shot);
    else if (c.i === 0) this.game.setShot(null);
    if (line.who === 'RADIO') sfx.static();
    c.chars = 0;
    c.full = false;
    c.t = 0;
  }

  advanceCut() {
    const c = this.cut;
    if (!c) return;
    const line = c.lines[c.i];
    if (c.chars < line.text.length) { c.full = true; c.chars = line.text.length; return; }
    c.i++;
    if (c.i >= c.lines.length) this.finishCut();
    else this.showCutLine();
  }

  // ---------- ban đêm ----------
  showHud() {
    this.cut = null;
    this.page = null;
    this.modalPage = null;
  }

  showPause() {
    this.setPage(makePage({
      id: 'pause', x: 250, y: 40, w: 460, h: 460,
      blocks: [
        { t: 'h', text: L('Tạm dừng', 'Paused'), align: 'center' },
        { t: 'btn', label: L('Tiếp tục chiến đấu', 'Resume fighting'), act: 'resume', primary: true },
        this.toggleItem('sound'), this.toggleItem('music'), this.toggleItem('shake'),
        { t: 'btn', label: L('Về menu', 'Quit to menu'), sub: L('Đêm này sẽ chơi lại từ đầu', 'This night restarts'), act: 'quit' },
      ],
    }));
  }

  showGameOver(info) {
    const d = this.game.data;
    this.setPage(makePage({
      id: 'over', x: 200, y: 40, w: 560, h: 460, tint: 'red',
      blocks: [
        { t: 'eyebrow', text: `${L('Đêm', 'Night')} ${info.night}`, color: C.red },
        { t: 'h', text: L('HÀNG RÀO ĐÃ VỠ', 'THE BARRICADE HAS FALLEN'), color: C.red, size: 36 },
        { t: 'p', text: plain(GAMEOVER_LINES[Math.floor(Math.random() * GAMEOVER_LINES.length)]) },
        { t: 'p', text: L(`${d.night - 1} đêm sống sót · ${d.totalKills} zombie đã hạ · ${d.headshots || 0} headshot`, `${d.night - 1} nights survived · ${d.totalKills} zombies killed · ${d.headshots || 0} headshots`), color: C.text, bold: true },
        { t: 'btn', label: `${L('Thử lại đêm', 'Retry night')} ${info.night}`, act: 'retry', primary: true },
        { t: 'btn', label: L('Chiến dịch mới', 'New campaign'), act: 'new', arg: 'confirm' },
        { t: 'btn', label: L('Menu chính', 'Main menu'), act: 'menu' },
      ],
    }), false);
  }

  showVictory() {
    const d = this.game.data;
    sfx.victory();
    this.setPage(makePage({
      id: 'victory', x: 160, y: 30, w: 640, h: 480,
      blocks: [
        { t: 'eyebrow', text: L('Chiến dịch hoàn thành', 'Campaign complete') },
        { t: 'h', text: L('BẠN ĐÃ SỐNG SÓT', 'YOU SURVIVED'), color: C.gold, size: 40 },
        { t: 'p', text: L('Một trăm đêm, từ Bến Sương tới Trạm Hải Đăng. Bầy đàn đã ngủ, nhưng chưa chết, và ở phía bên kia biển, Trạm 02 vừa bắt đầu phát. Còn tiếp ở Phần 2.', 'One hundred nights, from Ben Suong to Lighthouse Station. The horde sleeps, but it is not dead, and across the sea Station 02 has just started broadcasting. To be continued in Part 2.') },
        { t: 'p', text: L(`${d.totalKills} zombie đã hạ · ${d.headshots || 0} headshot · ${(d.met || d.crew).length}/${SURVIVORS.length} đồng đội đã gặp`, `${d.totalKills} zombies killed · ${d.headshots || 0} headshots · ${(d.met || d.crew).length}/${SURVIVORS.length} companions met`), color: C.text, bold: true },
        { t: 'btn', label: L('Ở lại chiến đấu · Chế độ vô tận', 'Keep fighting · Endless mode'), act: 'endless', primary: true },
        { t: 'btn', label: L('Menu chính', 'Main menu'), act: 'menu' },
      ],
    }), false);
  }

  // ---------- ban ngày ----------
  showDay(info) {
    this.hhTab = 'plan';
    super.showDay(info);
  }

  showEvent(ev) {
    this.currentEvent = ev;
    this.modal(this.modalPage$({
      blocks: [
        { t: 'eyebrow', text: `${L('Buổi sáng · Ngày', 'Morning · Day')} ${this.game.data.night}` },
        { t: 'h', text: ev.title },
        { t: 'p', text: ev.text },
        ...ev.choices.map((c, i) => ({ t: 'btn', label: c.label, sub: c.hint, act: 'event', arg: String(i), primary: i === 0 })),
      ],
    }));
  }

  resolveEvent(i) {
    const ev = this.currentEvent;
    if (!ev) return;
    const d = this.game.data;
    const result = ev.choices[Number(i)].run(d, barricadeMax(d.barricadeLevel));
    this.currentEvent = null;
    saveGame(d);
    this.renderDay();
    this.modal(this.modalPage$({
      y: 90, h: 360,
      blocks: [{ t: 'h', text: ev.title }, { t: 'p', text: plain(result), color: C.text }],
      footer: [{ label: L('Tiếp tục', 'Continue'), act: 'closeModal', primary: true }],
    }));
  }

  survivorCard(s) {
    return this.modalPage$({
      blocks: [
        { t: 'card', canvas: characterPortraitCanvas(s.id, s.weapon), size: 130, sub: L('Người sống sót mới', 'New survivor'), title: `${s.name} · ${s.role}`, text: plain(s.intro) },
        { t: 'p', text: `${L('Kỹ năng', 'Perk')}: ${plain(s.perk)}`, color: C.gold },
      ],
      footer: [{ label: L('Chào mừng', 'Welcome'), act: 'closeModal', primary: true }],
    });
  }

  renderDay(keep = true) {
    const g = this.game, d = g.data;
    if (!d) return;
    const max = barricadeMax(d.barricadeLevel);
    const used = this.alloc.repair + this.alloc.scav + this.alloc.search;
    const info = this.dayInfo;
    const hours = this.dayHours();
    const tab = this.hhTab || 'plan';
    const blocks = [];
    if (tab === 'plan') {
      const n = this.dayNotes(info);
      if (info) blocks.push({ t: 'p', text: plain(this.recap(info)), color: C.text });
      if (n.radio) blocks.push({ t: 'warn', soft: true, text: `${whoLabel(n.radio.who)}: ${plain(n.radio.text)}` });
      for (const h of [n.resetWarn, n.threatWarn, n.warn, n.foodWarn, n.squadWarn]) {
        if (!h) continue;
        for (const part of String(h).split(/<\/div>/)) {
          const t = plain(part);
          if (t) blocks.push({ t: 'warn', soft: /warn soft/.test(part), text: t });
        }
      }
      if (n.forecast) blocks.push({ t: 'warn', soft: true, text: plain(n.forecast.replace(/<\/span>/, ':</span>\n').replace(/<\/b>/g, ':</b>')) });
      blocks.push({ t: 'h', size: 26, text: this.dayDone ? L('Kết quả trong ngày', "Today's results") : L(`Kế hoạch ban ngày · còn ${hours - used} giờ`, `Day plan · ${hours - used} hours left`) });
      blocks.push({ t: 'dots', total: hours, segs: [{ n: this.alloc.repair, color: '#d9a33a' }, { n: this.alloc.scav, color: '#5aa64a' }, { n: this.alloc.search, color: '#4a8ad9' }] });
      if (this.dayDone) {
        for (const l of this.dayLog) blocks.push({ t: 'p', text: plain(l.text), color: C.text, indent: 6 });
      } else {
        const step = (k, label, sub) => ({ t: 'step', key: 'step|' + k, stepKey: k, label, sub, value: this.alloc[k], canMinus: this.alloc[k] > 0, canPlus: used < hours });
        blocks.push(step('repair', L('Sửa hàng rào', 'Repair barricade'), L(`+${Math.round(this.repairRate() * 100)}% độ bền mỗi giờ`, `+${Math.round(this.repairRate() * 100)}% durability per hour`)));
        blocks.push(step('scav', L('Lục lọi', 'Scavenge'), L('Tiền, đạn, lựu đạn, may mắn có súng', 'Cash, ammo, grenades, maybe a gun')));
        blocks.push(step('search', L('Tìm người sống sót', 'Search for survivors'), this.availableRecruits().length ? L('Khó tìm, thường mất nhiều ngày', 'Hard to find, often takes several days') : this.nextRecruitHint()));
        blocks.push({ t: 'btn', label: used ? L(`Thực hiện kế hoạch (${used} giờ)`, `Carry out the plan (${used} h)`) : L('Phân bổ ít nhất 1 giờ', 'Assign at least 1 hour'), act: 'doDay', primary: true, disabled: !used });
      }
    } else if (tab === 'crew') {
      const onWall = d.squad.filter((id) => !(d.mates[id]?.injured > 0)).length;
      blocks.push({ t: 'p', text: L(`Trên hàng rào: ${onWall}/${MAX_SQUAD} · Người ở trại kiếm ~$${Math.round(CAMP_INCOME * (1 + d.night * 0.04))} mỗi sáng`, `On the barricade: ${onWall}/${MAX_SQUAD} · Each person in camp earns ~$${Math.round(CAMP_INCOME * (1 + d.night * 0.04))} every morning`), color: C.text });
      const curAct = actFor(d.night);
      for (const s of SURVIVORS.filter((x) => d.crew.includes(x.id) || (!d.endless && x.act === curAct))) {
        if (!d.crew.includes(s.id)) { blocks.push({ t: 'p', text: L('? Chưa tìm thấy: dành giờ ban ngày đi tìm người sống sót.', '? Not found yet: spend daytime hours searching for survivors.'), color: C.faint }); continue; }
        const m = d.mates[s.id] || { xp: 0, injured: 0 };
        const lv = mateLevel(m.xp), nextXp = MATE_XP[lv] ?? null;
        const inSquad = d.squad.includes(s.id), hurt = m.injured > 0;
        const status = hurt ? L(`Bị thương · nghỉ ${m.injured} đêm`, `Injured · resting ${m.injured} night${m.injured > 1 ? 's' : ''}`) : inSquad ? L('Trên hàng rào', 'On the barricade') : L('Ở trại', 'In camp');
        blocks.push({
          t: 'btn', icon: characterPortraitCanvas(s.id, s.weapon), iconW: 56, iconH: 56,
          label: `${s.name} · ${s.role} · ${L('cấp', 'lv')} ${lv}`,
          sub: `${plain(s.perk)}\n${status} · ${WEAPONS[s.weapon].name} · ${nextXp ? `${m.xp}/${nextXp} XP` : L('cấp tối đa', 'max level')}`,
          subColor: hurt ? '#ff9a80' : C.dim,
          right: inSquad ? L('Về trại', 'To camp') : L('Ra trận', 'Deploy'), rightColor: inSquad ? C.dim : C.green,
          act: 'squad', arg: s.id, disabled: hurt && !inSquad, on: inSquad,
        });
      }
    } else {
      for (const it of this.shopItems()) {
        blocks.push({
          t: 'btn', key: 'buy|' + it.id,
          icon: it.icon ? weaponIconCanvas(it.icon) : null, iconW: 80, iconH: 32,
          // gọn: tên + một dòng chỉ số; mô tả dài chỉ hiện khi đang chọn món đó
          label: plain(it.title),
          sub: it.stats ? plain(it.stats) : it.owned ? plain(it.desc) : '',
          more: it.stats || !it.owned ? plain(it.desc) : '',
          right: it.price ? `$${it.price}` : '', tag: it.tag ? plain(it.tag) : '',
          act: 'buy', arg: it.id, disabled: it.disabled || d.cash < it.price, owned: it.owned,
        });
      }
    }
    const tabs = [
      { id: 'plan', label: L('Kế hoạch', 'Plan') },
      { id: 'weapons', label: L('Vũ khí', 'Weapons') },
      { id: 'gear', label: L('Trang bị', 'Gear') },
      { id: 'defense', label: L('Phòng thủ', 'Defense') },
      { id: 'crew', label: `${L('Đồng đội', 'Crew')} ${d.crew.length}` },
    ];
    const footer = [
      { label: L('Lưu & về menu', 'Save & quit'), act: 'quit' },
      { label: this.dayDone ? L(`Bắt đầu Đêm ${d.night}`, `Start Night ${d.night}`) : L('Dùng giờ ban ngày trước', 'Use your daytime first'), act: 'startNight', primary: true, disabled: !this.dayDone },
    ];
    const p = makePage({ id: 'day:' + tab, x: 16, y: 122, w: 928, h: 410, blocks, footer, tabs, startAct: 'startNight', dayMax: max });
    this.setPage(p, keep);
  }

  // ---------- vòng lặp ----------
  update(dt) {
    this.time = (this.time || 0) + dt;
    const c = this.cut;
    if (c && !c.full) {
      const line = c.lines[c.i];
      c.t += dt;
      const n = Math.min(line.text.length, Math.floor(c.t / 0.024));
      if (n > c.chars) {
        if (line.text[n - 1] !== ' ' && n % 2 === 0) sfx.typeTick();
        c.chars = n;
      }
    }
  }

  draw(ctx) {
    const g = this.game;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    if (this.cut) this.drawCut(ctx);
    else if (g.state === 'night') this.drawNightHud(ctx);
    else if (this.page) {
      const p = this.page;
      if (p.id === 'menu') this.drawMenuBack(ctx);
      else if (p.id.startsWith('day:')) this.drawDayBack(ctx, p);
      else {
        ctx.fillStyle = p.tint === 'red' ? 'rgba(60,0,0,0.55)' : 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, W, H);
        panel(ctx, p.x - 6, p.y - 6, p.w + 12, p.h + 12);
      }
      drawPage(ctx, p, this.time);
      if (!this.modalPage) this.drawHints(ctx, p);
    }
    if (this.modalPage) {
      const m = this.modalPage;
      if (!m.laid) { layout(ctx, m); ensureFocus(m); scrollToFocus(m); }
      // khung vừa nội dung
      const need = Math.min(470, m.contentH + (m.footer.length ? 64 : 0));
      if (need < m.h) { m.y = (H - need) / 2; m.h = need; }
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
      panel(ctx, m.x - 6, m.y - 6, m.w + 12, m.h + 12);
      drawPage(ctx, m, this.time);
      hints(ctx, [['A', L('Chọn', 'Select')], ...(m.footer.some((b) => b.act === 'closeModal') ? [['B', L('Đóng', 'Close')]] : [])], W - 16, H - 14);
    }
    ctx.restore();
  }

  drawHints(ctx, p) {
    const list = [['A', L('Chọn', 'Select')]];
    if (p.tabs) list.push(['L1/R1', L('Đổi tab', 'Tabs')], ['Start', L('Bắt đầu đêm', 'Start night')]);
    else if (p.backAct || this.game.state === 'paused') list.push(['B', L('Quay lại', 'Back')]);
    if (p.id === 'menu') return hints(ctx, list, W - 16, H - 14);
    if (p.tabs) return; // màn ban ngày có hàng gợi ý riêng
    hints(ctx, list, W - 16, H - 14);
  }

  drawMenuBack(ctx) {
    const grd = ctx.createLinearGradient(0, 0, 560, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0.78)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, 560, H);
    ctx.textAlign = 'left';
    ctx.font = font(600, 16, DF); ctx.fillStyle = C.gold;
    ctx.fillText(L('MỘT ĐÀI PHÁT THANH · MỘT HÀNG RÀO · BẾN SƯƠNG', 'ONE RADIO STATION · ONE BARRICADE · BEN SUONG'), 34, 44);
    ctx.font = font(700, 70, DF); ctx.fillStyle = '#efdcae';
    ctx.fillText('BARRICADE', 30, 112);
    ctx.fillStyle = '#d8402e';
    ctx.fillText('NIGHTS', 30, 180);
  }

  drawDayBack(ctx, p) {
    const d = this.game.data;
    ctx.fillStyle = 'rgba(8,6,10,0.72)'; ctx.fillRect(0, 0, W, H);
    // tiêu đề + chỉ số
    const campaign = !d.endless && d.night <= CAMPAIGN_NIGHTS;
    const act = actFor(d.night);
    ctx.textAlign = 'left';
    ctx.font = font(600, 16, DF); ctx.fillStyle = C.gold;
    const left = act * ACT_LENGTH - d.night + 1;
    ctx.fillText((campaign ? L(`Màn ${stageFor(d.night)} · Chương ${act} · ${ACT_NAMES[act]} · còn ${left} đêm`, `Stage ${stageFor(d.night)} · Chapter ${act} · ${ACT_NAMES[act]} · ${left} night${left > 1 ? 's' : ''} left`) : L('Ban ngày · chế độ vô tận', 'Daytime · endless mode')).toUpperCase(), 20, 26);
    ctx.font = font(700, 32, DF); ctx.fillStyle = C.text;
    ctx.fillText(`${L('Chuẩn bị cho Đêm', 'Prepare for Night')} ${campaign ? `${d.night - (stageFor(d.night) - 1) * STAGE_LENGTH}/${STAGE_LENGTH}` : d.night}${isBossNight(d.night) ? L(' · trăng máu', ' · blood moon') : ''}`, 20, 62);
    const stats = [
      [`$${d.cash}`, L('tiền', 'cash'), C.green],
      [`${d.food || 0}`, L(`đồ hộp (ăn ${this.eatPerDay()})`, `food (eat ${this.eatPerDay()})`), (d.food || 0) < this.eatPerDay() ? C.red : C.text],
      [`${Math.ceil(d.hp)}/${p.dayMax}`, L('hàng rào', 'barricade'), C.text],
      [`${d.squad.filter((id) => !(d.mates[id]?.injured > 0)).length}/${MAX_SQUAD}`, L('trên rào', 'on wall'), C.text],
    ];
    let x = W - 16;
    ctx.textAlign = 'right';
    for (let i = stats.length - 1; i >= 0; i--) {
      const [v, lab, col] = stats[i];
      ctx.font = font(500, 15); const lw = ctx.measureText(lab).width;
      ctx.font = font(700, 26, DF); const vw = ctx.measureText(v).width;
      const cw = Math.max(lw, vw);
      ctx.fillStyle = col; ctx.fillText(v, x, 40);
      ctx.font = font(500, 15); ctx.fillStyle = C.faint; ctx.fillText(lab, x, 60);
      x -= cw + 22;
    }
    // tab
    const tabs = p.tabs;
    const tw = (W - 32) / tabs.length;
    tabs.forEach((t, i) => {
      const on = t.id === (this.hhTab || 'plan');
      const tx = 16 + i * tw;
      ctx.fillStyle = on ? 'rgba(168,50,42,0.9)' : 'rgba(255,255,255,0.06)';
      rr(ctx, tx + 2, 76, tw - 4, 38, 7); ctx.fill();
      ctx.font = font(on ? 700 : 600, 20, DF); ctx.fillStyle = on ? '#fff' : C.dim; ctx.textAlign = 'center';
      ctx.fillText(t.label, tx + tw / 2, 102);
    });
    ctx.textAlign = 'left';
    badge(ctx, 18, 95, 'L1', '#3a3034'); badge(ctx, W - 50, 95, 'R1', '#3a3034');
  }

  drawCut(ctx) {
    const c = this.cut, line = c.lines[c.i];
    // dải đen điện ảnh
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(0, 0, W, 34);
    if (c.chapter) {
      ctx.font = font(600, 18, DF); ctx.fillStyle = C.gold; ctx.textAlign = 'center';
      ctx.fillText(plain(c.chapter).toUpperCase(), W / 2, 24);
    }
    const text = line.text.slice(0, c.chars);
    const f = font(line.who === 'RADIO' ? 500 : 400, 24, BF);
    const lines = wrap(ctx, line.text, W - 80, f);
    const bh = Math.max(120, 54 + lines.length * 33 + 24);
    const by = H - bh - 8;
    ctx.fillStyle = 'rgba(8,6,10,0.88)';
    rr(ctx, 16, by, W - 32, bh, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(232,190,120,0.25)'; ctx.lineWidth = 2; ctx.stroke();
    const who = whoLabel(line.who);
    ctx.font = font(700, 20, DF);
    ctx.fillStyle = line.who === 'RADIO' ? '#7ad0ff' : line.who === 'NHẬT KÝ' ? '#d8c08a' : C.gold;
    ctx.textAlign = 'left';
    ctx.fillText(String(who || '').toUpperCase(), 40, by + 32);
    // chữ chạy: cắt theo các dòng đã ngắt sẵn để chữ không nhảy dòng
    ctx.font = f;
    ctx.fillStyle = line.who === 'RADIO' ? '#cfeaff' : C.text;
    let left = text.length;
    lines.forEach((l, i) => {
      if (left <= 0) return;
      const part = l.slice(0, left);
      ctx.fillText(part, 40, by + 68 + i * 33);
      left -= l.length + 1;
    });
    hints(ctx, [['A', c.chars >= line.text.length ? L('Tiếp', 'Next') : L('Hiện hết', 'Show all')], ['Start', L('Bỏ qua', 'Skip')]], W - 30, by + bh - 18);
  }

  drawNightHud(ctx) {
    const g = this.game, d = g.data;
    if (!d) return;
    const owned = WEAPON_ORDER.filter((id) => d.weapons[id]);
    const cur = d.current, st = d.weapons[cur], w = WEAPONS[cur];
    // ô súng gọn ở góc dưới trái: biểu tượng · đạn · lựu đạn
    const bx = 10, by = H - 58, bw = 214, bh = 48;
    ctx.fillStyle = 'rgba(8,8,14,0.62)';
    rr(ctx, bx, by, bw, bh, 7); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(weaponIconCanvas(cur), bx + 6, by + 6, 70, 28);
    ctx.imageSmoothingEnabled = true;
    ctx.font = font(600, 14, DF); ctx.fillStyle = C.dim; ctx.textAlign = 'left';
    ctx.fillText(w.name.toUpperCase(), bx + 8, by + 45);
    ctx.font = font(700, 28, DF);
    ctx.fillStyle = st.mag === 0 ? C.red : C.text;
    const ammo = g.reloadT > 0 ? '···' : String(st.mag);
    ctx.fillText(ammo, bx + 86, by + 34);
    const aw = ctx.measureText(ammo).width;
    ctx.font = font(600, 16, DF); ctx.fillStyle = C.faint;
    ctx.fillText(`/ ${w.infinite ? '∞' : st.reserve}`, bx + 90 + aw, by + 34);
    // lựu đạn
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(weaponIconCanvas('grenade'), bx + 164, by + 8, 40, 16);
    ctx.imageSmoothingEnabled = true;
    ctx.font = font(700, 20, DF); ctx.fillStyle = d.grenades > 0 ? C.text : C.faint; ctx.textAlign = 'center';
    ctx.fillText(String(d.grenades), bx + 184, by + 42);
    ctx.textAlign = 'left';
    // các súng đang có: ô nhỏ phía trên, súng đang cầm sáng lên
    if (owned.length > 1) {
      let x = bx;
      for (const id of owned) {
        const on = id === cur, empty = d.weapons[id].mag === 0 && (WEAPONS[id].infinite || d.weapons[id].reserve === 0);
        ctx.fillStyle = on ? 'rgba(168,50,42,0.85)' : 'rgba(8,8,14,0.55)';
        rr(ctx, x, by - 24, 40, 20, 4); ctx.fill();
        ctx.globalAlpha = empty ? 0.35 : 1;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(weaponIconCanvas(id), x + 3, by - 21, 34, 14);
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 1;
        x += 43;
      }
    }
    // gợi ý nút ở 2 đêm đầu
    if (d.night <= 2 && !d.endless) {
      hints(ctx, [['A', L('Bắn', 'Fire')], ['X', L('Nạp', 'Reload')], ['Y', L('Đổi súng', 'Switch')], ['L1', L('Lựu đạn', 'Grenade')]], W - 14, H - 18);
    }
  }
}

