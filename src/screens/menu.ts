import { getLang, setLang, t } from '../i18n';
import { BUILD } from '../version';
import type { Season } from '../game/season';
import { loadSeason, loadSettings, loadTeam, raceView, saveSettings, type RaceViewMode } from '../game/store';
import { TRACKS, type Track } from '../sim';
import { $, esc, placeName, trackDesc } from '../ui/common';
import { lastGame } from './multi';
import { soundButton, wireSound } from '../ui/assets';
import { goldenNum, refreshGolden, setGolden } from '../net/golden';

export interface MenuActions {
  startSeason: (races: number) => void;
  continueSeason: (s: Season) => void;
  abandonSeason: () => void;
  quickRace: (track: Track) => void;
  multiplayer: (rejoin?: string) => void;
  editTeam: () => void;
}

let races = 5;
let quickTrack = TRACKS[0];

/** Admin: who drives the golden car (a car number; every player's driver with it gets it). */
function adminPanel(done: () => void): void {
  const box = document.createElement('div');
  box.className = 'modal';
  const show = (msg = '') => {
    const now = goldenNum();
    box.innerHTML = `<div class="panel modal-box">
      <h2>⭐ ${t('adminTitle')}</h2>
      <p class="hint">${t('adminHint')}</p>
      <p>${t('adminNow')}: <b id="gnow">${now === null ? t('adminNobody') : `#${now}`}</b></p>
      <label for="gnum">${t('adminNum')}</label><input id="gnum" inputmode="numeric" maxlength="2" value="${now ?? ''}" />
      <label for="gpin">${t('adminPin')}</label><input id="gpin" type="password" autocomplete="off" />
      <div class="row-between mt"><button class="big" id="gsave">${t('adminSave')}</button><button id="gnone">${t('adminNobody')}</button></div>
      <p class="hint" id="gmsg">${esc(msg)}</p>
      <button class="mt" id="gclose">${t('back')}</button>
    </div>`;
    const send = async (num: number | null) => {
      const pin = (box.querySelector('#gpin') as HTMLInputElement).value;
      const err = await setGolden(pin, num);
      const text = !err ? '' : err === 'wrong PIN' ? t('adminWrongPin') : err.startsWith('no admin PIN') ? t('adminNoPin') : err === 'server not reachable' || err === 'no server' ? t('adminNoServer') : err;
      show(err ? `⚠️ ${text}` : `✅ ${t('adminSaved')}`);
    };
    (box.querySelector('#gsave') as HTMLButtonElement).onclick = () => {
      const n = Number((box.querySelector('#gnum') as HTMLInputElement).value);
      if (!Number.isInteger(n) || n < 2 || n > 99) return show('⚠️ 2–99');
      void send(n);
    };
    (box.querySelector('#gnone') as HTMLButtonElement).onclick = () => void send(null);
    (box.querySelector('#gclose') as HTMLButtonElement).onclick = () => {
      box.remove();
      done();
    };
  };
  document.body.appendChild(box);
  show();
  // update only the "now" line (re-drawing would clear what is being typed)
  void refreshGolden().then((n) => {
    const el = box.querySelector('#gnow');
    if (el) el.textContent = n === null ? t('adminNobody') : `#${n}`;
  });
}

/** Main menu: your team, season, single race, multiplayer. */
export function menuScreen(app: HTMLElement, a: MenuActions): void {
  // who has the golden car may have changed: ask the server, redraw if it did
  const before = goldenNum();
  void refreshGolden().then((n) => {
    if (n !== before && document.body.contains(app) && app.querySelector('.ver')) render();
  });
  const render = () => {
    const team = loadTeam();
    const saved = loadSeason();
    const settings = loadSettings();
    app.innerHTML = `
      <div class="row-between">
        <h1>🏁 ${t('appTitle')} <span class="ver">v${BUILD}</span></h1>
        <div class="seg">${soundButton(t('sound'))}</div>
      </div>
      <div class="langpick seg" id="langpick" role="group" aria-label="Sprache / Language">
        <button data-lang="de" class="${getLang() === 'de' ? 'on' : ''}">🇩🇪 Deutsch</button>
        <button data-lang="en" class="${getLang() === 'en' ? 'on' : ''}">🇬🇧 English</button>
      </div>
      <div class="menugrid">
        <div class="panel teamcard" style="border-left:6px solid ${team.color}">
          <h3>${t('yourTeam')}</h3>
          <div class="tc-name">${esc(team.name)}</div>
          ${team.drivers.map((d) => `<div class="tc-drv"><span class="chip" style="background:${team.color}"></span>${d.num === goldenNum() ? '<span class="gold">★</span>' : ''}#${d.num} ${esc(d.name)}</div>`).join('')}
          <button class="mt" id="edit">✏️ ${t('mEditTeam')}</button>
        </div>
        <div class="panel">
          <h3>🏆 ${t('mSeason')}</h3>
          ${
            saved
              ? `<button class="big" id="cont">${t('mContinue', { r: saved.results.length + 1, n: saved.trackIds.length })}</button>
                 <button class="mt small" id="abandon">${t('mAbandon')}</button>`
              : `<div class="seg">${[3, 5, 8].map((n) => `<button data-races="${n}" class="${n === races ? 'on' : ''}">${t('mRaces', { n })}</button>`).join('')}</div>
                 <button class="big" id="season">${t('mStartSeason')}</button>`
          }
        </div>
        <div class="panel">
          <h3>📱📱 ${t('mMulti')}</h3>
          <p class="hint">${t('mMultiHint')}</p>
          ${lastGame() ? `<button class="big" id="rejoin" style="background:#2a7a3a">🔄 ${t('mpRejoin', { code: lastGame()! })}</button>` : ''}
          <button class="big" id="multi" style="background:#1f4fbf">${t('mMulti')}</button>
        </div>
        <div class="panel">
          <h3>⚙️ ${t('mOptions')}</h3>
          <button class="opt${settings.cards ? ' on' : ''}" id="optcards"><b>${t('optCards')}</b><small>${t('optCardsHint')}</small></button>
          <button class="opt mt${settings.skipQuali ? ' on' : ''}" id="optskip"><b>${t('optSkipQuali')}</b><small>${t('optSkipQualiHint')}</small></button>
          <div class="mt"><b class="small">${t('optView')}</b>
            <div class="seg viewpick" id="optview">${(['2d', '3d', 'diorama'] as const)
              .map((v) => `<button data-view="${v}" class="${raceView(settings) === v ? 'on' : ''}">${t(v === '2d' ? 'view2d' : v === '3d' ? 'view3d' : 'viewDiorama')}</button>`)
              .join('')}</div>
            <small class="hint">${t('optViewHint')}</small>
          </div>
        </div>
        <div class="panel quickpanel">
          <h3>🏎️ ${t('mQuickRace')}</h3>
          <div class="tracks">${TRACKS.map(
            (tr) => `<button data-track="${tr.id}" class="${tr === quickTrack ? 'on' : ''}">${esc(placeName(tr.name))}<small>${tr.laps} ${t('laps')}</small></button>`,
          ).join('')}</div>
          <p class="hint mt">${esc(trackDesc(quickTrack))}</p>
          <button class="big" id="quick">${t('mPlay')}</button>
        </div>
      </div>`;
    $('langpick').querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
      b.onclick = () => {
        setLang(b.dataset.lang as 'de' | 'en');
        render();
      };
    });
    wireSound(app);
    // hidden admin page: tap the version number 5 times
    let taps = 0;
    let tapTimer = 0;
    (app.querySelector('.ver') as HTMLElement).onclick = () => {
      taps++;
      clearTimeout(tapTimer);
      tapTimer = window.setTimeout(() => (taps = 0), 1500);
      if (taps >= 5) {
        taps = 0;
        adminPanel(render);
      }
    };
    $('edit').onclick = a.editTeam;
    $('optcards').onclick = () => {
      saveSettings({ ...settings, cards: !settings.cards });
      render();
    };
    $('optview').querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
      b.onclick = () => {
        saveSettings({ ...settings, view3d: undefined, view: b.dataset.view as RaceViewMode });
        render();
      };
    });
    $('optskip').onclick = () => {
      saveSettings({ ...settings, skipQuali: !settings.skipQuali });
      render();
    };
    $('multi').onclick = () => a.multiplayer();
    const rejoin = document.getElementById('rejoin');
    if (rejoin) rejoin.onclick = () => a.multiplayer(lastGame()!);
    $('quick').onclick = () => a.quickRace(quickTrack);
    app.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((b) => {
      b.onclick = () => {
        quickTrack = TRACKS.find((x) => x.id === b.dataset.track)!;
        render();
      };
    });
    app.querySelectorAll<HTMLButtonElement>('[data-races]').forEach((b) => {
      b.onclick = () => {
        races = Number(b.dataset.races);
        render();
      };
    });
    if (saved) {
      $('cont').onclick = () => a.continueSeason(saved);
      $('abandon').onclick = () => {
        a.abandonSeason();
        render();
      };
    } else $('season').onclick = () => a.startSeason(races);
  };
  render();
}
