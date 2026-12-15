import { bindMahjongSnow } from './mahjong-snow.js?v=1.0.2';

export function createMahjongDialog({ followGarden = false, gardenScene } = {}) {
  const template = document.createElement('template');
  // 设置会盖住牌桌的顶层，切换外观时两层都要露出同色的视口边缘。
  const themeEdges = `
    <span class="mahjong-theme-edge is-top" aria-hidden="true"></span>
    <span class="mahjong-theme-edge is-bottom" aria-hidden="true"></span>`;
  template.innerHTML = `
  <dialog id="mahjong" class="mahjong" aria-labelledby="mahjong-title">
    <div class="mahjong-snow" aria-hidden="true" hidden></div>
    ${themeEdges}
    <div id="mahjong-feedback-layer" class="mahjong-feedback-layer" aria-hidden="true"></div>
    <span id="mahjong-gain-status" class="mahjong-gain-status" role="status" aria-live="polite"></span>
    <header class="mahjong-header">
      <div class="mahjong-header-leading">
        <button id="close-mahjong" class="button hang" type="button" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span>回后院</span>
        </button>
        <h2 id="mahjong-title" class="mahjong-title">花开半夏麻将</h2>
      </div>
      <div class="mahjong-header-actions">
        <button id="mahjong-settings-open" class="button hang" type="button" aria-haspopup="dialog" aria-controls="mahjong-settings">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2"/><circle cx="13" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/></svg><span>设置</span>
          <svg class="mahjong-lamp-gear" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" stroke="none" fill-rule="evenodd" d="M10 1h4l.7 3 1.6.7L19 3l2.8 2.9-1.7 2.7.7 1.5L24 11v3l-3.2.8-.7 1.6 1.6 2.5-2.9 2.8-2.6-1.7-1.6.7L14 24h-4l-.8-3.3-1.6-.7L5 21.7l-2.8-2.8 1.7-2.6-.7-1.5L0 14v-3.6l3.2-.8.7-1.5L2.3 5.5l2.8-2.7 2.7 1.7 1.5-.6ZM16.8 12a4.8 4.8 0 1 0-9.6 0 4.8 4.8 0 1 0 9.6 0"/>
          </svg>
        </button>
        <button id="mahjong-ranking-open" class="button hang" type="button" aria-haspopup="dialog" aria-controls="mahjong-ranking">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20v-7h5v7m0 0V5h6v15m0 0v-9h5v9M3 20h18"/></svg><span>排行</span>
        </button>
        <button id="mahjong-guide-open" class="button hang" type="button" aria-haspopup="dialog" aria-controls="mahjong-guide-dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-3-3-7-3-9-2v15c2-1 6-1 9 2 3-3 7-3 9-2V4c-2-1-6-1-9 2Zm0 0v15"/></svg><span>规则</span>
        </button>
        <button class="button mahjong-text-button" id="mahjong-settle" type="button" hidden>放弃</button>
      </div>
    </header>
    <div id="mahjong-hud" class="mahjong-hud" aria-label="当前牌局状态" hidden>
      <div class="mahjong-scorecard">
        <div class="mahjong-round">
          <h3 id="mahjong-round"></h3>
          <div id="mahjong-round-actions" class="mahjong-round-actions">
            <button class="button hang" id="mahjong-joker-open" type="button" aria-haspopup="dialog" aria-controls="mahjong-joker-dialog">增益</button>
          </div>
          <div class="mahjong-round-score">
            <span class="mahjong-label">本局得分</span>
            <div class="mahjong-score-numbers"><strong id="mahjong-score"></strong><span id="mahjong-score-gain" class="mahjong-score-gain" aria-live="polite" hidden></span><span id="mahjong-target"></span></div>
          </div>
        </div>
        <progress id="mahjong-progress" aria-label="本局得分进度"></progress>
      </div>
      <div id="mahjong-counts" class="mahjong-counts"></div>
    </div>
    <div class="mahjong-body">
      <p id="mahjong-status" class="mahjong-status" role="status"></p>
      <button class="button hang" id="mahjong-retry" type="button" hidden>重试</button>
      <section id="mahjong-receipt" class="mahjong-receipt" aria-labelledby="mahjong-receipt-title" hidden>
        <h3 id="mahjong-receipt-title"></h3>
        <p id="mahjong-receipt-self-draw" class="mahjong-receipt-self-draw" role="status" hidden></p>
        <dl id="mahjong-receipt-totals"></dl>
      </section>
      <section id="mahjong-lobby" class="mahjong-lobby" hidden>
        <h3>开新局</h3>
        <p id="mahjong-wallet" role="status" hidden></p>
        <p>十一张起手，连闯八关。过关后可在小铺选购增益。</p>
        <div id="mahjong-lobby-actions" class="mahjong-lobby-actions">
          <button id="mahjong-start" class="button primary" type="button">使用花开半夏入场券开局</button>
          <button id="mahjong-buy-ticket" class="button hang" type="button">去小卖部买入场券</button>
        </div>
      </section>
      <section id="mahjong-table" class="mahjong-table" aria-label="当前牌局" hidden>
        <section id="mahjong-final-choice" class="mahjong-lobby" aria-labelledby="mahjong-final-title" hidden>
          <h3 id="mahjong-final-title">已达标，通关已锁定</h3>
          <p id="mahjong-final-summary" role="status"></p>
          <div class="mahjong-lobby-actions">
            <button id="mahjong-final-settle" class="button primary" type="button">立即结算</button>
            <button id="mahjong-final-continue" class="button hang" type="button">继续打剩余手数</button>
          </div>
        </section>
        <div id="mahjong-play-area" class="mahjong-play-area" hidden>
          <div id="mahjong-round-choices" class="mahjong-choices" hidden></div>
          <div class="mahjong-hand-card">
            <div class="mahjong-hand-head">
              <h3>手牌 <span id="mahjong-hand-count"></span></h3>
              <svg class="celadon-lotus" width="62" height="28" viewBox="0 0 62 28" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="M31 22Q21 15 31 2Q41 15 31 22ZM31 22Q16 21 15 7Q27 9 31 22Q35 9 47 7Q46 21 31 22Z"/>
                <path d="M31 22Q14 26 7 14L17 15M31 22Q48 26 55 14L45 15M0 23H14M48 23H62M21 26H41" opacity=".65"/>
              </svg>
              <span class="celadon-selected" id="mahjong-selected-count" aria-hidden="true"></span>
            </div>
            <p id="mahjong-selection-tip" class="mahjong-selection-tip" hidden>
              <span>点击空白处取消选择</span>
              <button id="mahjong-selection-tip-dismiss" type="button">不再提示</button>
            </p>
            <div class="mahjong-hand-wrap">
              <div id="mahjong-hand" class="mahjong-hand" role="group" aria-label="手牌"></div>
              <div id="mahjong-hand-actions" class="mahjong-hand-actions">
                <div id="mahjong-selection-actions" class="mahjong-selection-actions" role="group" aria-label="选牌操作" hidden>
                  <button class="button hang" id="mahjong-discard" type="button">换牌</button>
                  <button class="button hang" id="mahjong-wealth" type="button" hidden>聚财</button>
                  <button class="button primary" id="mahjong-play" type="button">出牌</button>
                </div>
              </div>
            </div>
          </div>
          <p id="mahjong-draw-hint" class="mahjong-placeholder" hidden></p>
          <div id="mahjong-preview" class="mahjong-preview" hidden>
            <div id="mahjong-formula" class="mahjong-formula" aria-live="polite"></div>
            <details class="mahjong-breakdown" id="mahjong-breakdown" hidden>
              <summary>计分明细</summary>
              <div id="mahjong-triggers" class="mahjong-triggers"></div>
            </details>
          </div>
        </div>
        <div id="mahjong-shop" class="mahjong-shop" hidden>
          <div class="mahjong-shop-head">
            <div class="mahjong-shop-heading">
              <h3 id="mahjong-shop-title">增益小铺</h3>
              <strong id="mahjong-shop-balance" class="mahjong-shop-balance"></strong>
            </div>
            <p id="mahjong-shop-reward" class="mahjong-shop-reward"></p>
          </div>
          <p id="mahjong-shop-notice" class="mahjong-shop-notice" role="status"></p>
          <p id="mahjong-next-boss" class="mahjong-boss" hidden></p>
          <div id="mahjong-shop-choices" class="mahjong-choices" hidden></div>
          <section class="mahjong-shop-bonuses" aria-labelledby="mahjong-shop-title">
            <div class="mahjong-shelf is-joker">
              <h4>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 3 4 2 4-2-1 5H9L8 3Zm1 5c-1 3-5 5-5 9a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4c0-4-4-6-5-9M9 11h6"/></svg>
                <span>锦囊 <small>触发加分</small></span>
                <small id="mahjong-shop-kit-count" class="mahjong-shop-kit-count"></small>
              </h4>
              <div id="mahjong-shop-jokers" class="mahjong-shop-grid"></div>
            </div>
            <div class="mahjong-shelf is-prop">
              <h4>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3c0 5-2 7-7 8 5 1 7 3 7 8 1-5 3-7 8-8-5-1-7-3-8-8Zm8 12v6m-3-3h6"/></svg>
                <span>牌灵 <small>拓展牌组</small></span>
              </h4>
              <div id="mahjong-shop-props" class="mahjong-shop-grid"></div>
            </div>
            <div class="mahjong-shelf is-tarot">
              <h4>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="7" width="11" height="14" rx="2"/><path d="M5 16 3 5a2 2 0 0 1 2-2h8m.5 8.5 2 2.5-2 2.5-2-2.5 2-2.5Z"/></svg>
                <span>牌符 <small>强化牌堆</small></span>
              </h4>
              <div id="mahjong-shop-tarots" class="mahjong-shop-grid"></div>
            </div>
            <div class="mahjong-shelf is-planet">
              <h4>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-3-3-7-3-9-2v15c2-1 6-1 9 2 3-3 7-3 9-2V4c-2-1-6-1-9 2Zm0 0v15M6 8c1.2 0 2 .3 3 1m6 0c1-.7 1.8-1 3-1"/></svg>
                <span>牌谱 <small>升阶牌型</small></span>
              </h4>
              <div id="mahjong-shop-planets" class="mahjong-shop-grid"></div>
            </div>
          </section>
        </div>
      </section>
    </div>
    <footer id="mahjong-controls" class="mahjong-controls" hidden>
      <div id="mahjong-play-actions" class="mahjong-actions" role="group" aria-label="出牌操作" hidden>
        <button class="button hang" id="mahjong-peek-draw" type="button">摸打</button>
        <button class="button hang" id="mahjong-hint" type="button"><span id="mahjong-hint-label">推荐选牌</span><span class="mahjong-hint-short" aria-hidden="true">推荐</span></button>
        <button class="button hang" id="mahjong-draw" type="button" aria-describedby="mahjong-draw-hint">
          <span id="mahjong-draw-label">加摸</span><small class="mahjong-draw-price" id="mahjong-draw-price">1 金币</small>
        </button>
      </div>
      <div id="mahjong-shop-actions" class="mahjong-shop-actions" role="group" aria-label="小铺操作" hidden>
        <button id="mahjong-elite" class="button mahjong-elite-button" type="button" hidden>赴精英桌</button>
        <button id="mahjong-reroll" class="button hang" type="button">刷新</button>
        <button id="mahjong-next-round" class="button primary" type="button">下一局</button>
      </div>
    </footer>
    ${followGarden ? `
    <div class="mahjong-shasha" hidden>
      <div class="mahjong-shasha-anchor">
        <button class="mahjong-shasha-pet" type="button" aria-label="小沙沙" title="点一下换动作，拖动或用方向键移动">
          <span class="mahjong-shasha-sprite" aria-hidden="true"></span>
          <span class="mahjong-shasha-zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>
          <span class="mahjong-shasha-notes" aria-hidden="true"><i>♪</i><i>♫</i></span>
        </button>
        <span class="mahjong-shasha-bubble" role="status" aria-atomic="true"></span>
      </div>
    </div>` : ''}
    <dialog class="mahjong-guide-dialog mahjong-settings-dialog" id="mahjong-settings" aria-labelledby="mahjong-settings-title">
      ${themeEdges}
      <header class="mahjong-guide-header">
        <h3 id="mahjong-settings-title">设置</h3>
        <button class="button hang mahjong-settings-close" id="mahjong-settings-close" type="button" aria-label="关闭设置" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </header>
      <div class="mahjong-guide-body mahjong-settings-body">
        <fieldset class="mahjong-appearance">
          <legend>外观</legend>
          <div class="mahjong-appearance-options">
            <label><input name="mahjong-appearance" type="radio" value="system" checked><span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path fill="currentColor" stroke="none" d="M12 4a8 8 0 0 1 0 16Z"/></svg>${followGarden ? '跟随小院' : '跟随系统'}
            </span></label>
            <label><input name="mahjong-appearance" type="radio" value="light"><span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>浅色
            </span></label>
            <label><input name="mahjong-appearance" type="radio" value="dark"><span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15A8 8 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z"/></svg>深色
            </span></label>
            <label><input name="mahjong-appearance" type="radio" value="snow-glass"><span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="2" y="2" width="20" height="20" rx="6" fill="#294059" stroke="#e6b875"/>
                <path d="M12 2v20M2 12h20" stroke="#ffdca3"/>
                <circle cx="17" cy="7" r="2.6" fill="#ffca71" stroke="none"/>
                <path d="M4 17q3-3 8 0t8 0" stroke="#d9f3ff"/>
              </svg>雪窗琉璃
            </span></label>
            <label><input name="mahjong-appearance" type="radio" value="sakura"><span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2"/><path d="M12 10c-4-7 4-7 0 0Zm2 1c7-4 7 4 0 0Zm-1 3c4 7-4 7 0 0Zm-3-1c-7 4-7-4 0 0Z"/></svg>樱花粉
            </span></label>
            <label><input name="mahjong-appearance" type="radio" value="blue-gold"><span>
              <i class="mahjong-blue-gold-swatch" aria-hidden="true"></i>蓝金
            </span></label>
            <label><input name="mahjong-appearance" type="radio" value="celadon"><span>
              <svg class="celadon-swatch" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="11" fill="#145446" stroke="#e0c080"/>
                <circle cx="10" cy="8" r="4" fill="#ffe6a2" stroke="none"/>
                <path d="M3 15L8 11L12 15L17 9L21 14M6 18H18" stroke="#c1e4d1"/>
              </svg>月下青瓷
            </span></label>
            <label><input name="mahjong-appearance" type="radio" value="winter-lamp"><span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1v3M8 4h8m-8 13h8m-4 0v5m-2-2v2m4-2v2" stroke="#b0783a"/>
                <rect x="4" y="5" width="16" height="11" rx="5" fill="#ffbf5a" stroke="#9c542a"/>
                <ellipse cx="12" cy="10.5" rx="3.6" ry="5.5" fill="#fff0b8" stroke="#e39442"/>
              </svg>冬夜暖灯
            </span></label>
          </div>
        </fieldset>
        <div class="mahjong-appearance-preview" aria-hidden="true">
          <span class="mahjong-appearance-sample-score"></span>
          <span id="mahjong-appearance-tiles" class="mahjong-appearance-tiles"></span>
        </div>
        <button id="mahjong-sound" class="mahjong-sound-switch" type="button" role="switch" aria-checked="true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM15 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/></svg>
          <span>声音</span><span class="mahjong-switch-track" aria-hidden="true"></span>
        </button>
        ${followGarden ? `
        <button id="mahjong-shasha-switch" class="mahjong-sound-switch" type="button" role="switch" aria-checked="true">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 0 1 16 0v5a8 8 0 0 1-16 0zM4 12c4 0 8-3 9-6 1 3 4 5 7 5M9 14v1m6-1v1m-4 3q1 1 2 0"/></svg>
          <span>悬浮小沙沙</span><span class="mahjong-switch-track" aria-hidden="true"></span>
        </button>` : ''}
      </div>
    </dialog>
    <dialog class="mahjong-guide-dialog mahjong-tile-details" id="mahjong-tile-details" aria-labelledby="mahjong-tile-details-title">
      <header class="mahjong-guide-header">
        <h3 id="mahjong-tile-details-title">牌面效果</h3>
        <button class="button hang" id="mahjong-tile-details-close" type="button" autofocus>关闭</button>
      </header>
      <div class="mahjong-guide-body">
        <dl id="mahjong-tile-details-list" class="mahjong-guide-jokers"></dl>
      </div>
    </dialog>
    <dialog class="mahjong-guide-dialog mahjong-example-dialog" id="mahjong-example-dialog"
      aria-labelledby="mahjong-example-title" aria-describedby="mahjong-example-description">
      <header class="mahjong-guide-header">
        <h3 id="mahjong-example-title"></h3>
        <button class="button hang" id="mahjong-example-close" type="button" autofocus>关闭</button>
      </header>
      <div class="mahjong-guide-body">
        <div id="mahjong-example-tiles" class="mahjong-example-tiles"></div>
        <p id="mahjong-example-description"></p>
      </div>
    </dialog>
    <dialog class="mahjong-guide-dialog mahjong-joker-dialog" id="mahjong-joker-dialog" aria-labelledby="mahjong-joker-title">
      <header class="mahjong-guide-header">
        <h3 id="mahjong-joker-title">本局增益</h3>
        <button class="button hang" id="mahjong-joker-close" type="button" autofocus>关闭</button>
      </header>
      <div class="mahjong-guide-body">
        <section class="mahjong-guide-section" aria-labelledby="mahjong-bonus-title">
          <h4 id="mahjong-bonus-title">当前固定加成</h4>
          <div id="mahjong-bonus-totals" class="mahjong-counts"></div>
          <p>只算每手都会生效的部分（含本关临时加成）；按牌型、留牌或点化触发的加成不计入。</p>
        </section>
        <section class="mahjong-guide-section" aria-labelledby="mahjong-kit-title">
          <h4 id="mahjong-kit-title">锦囊 <small id="mahjong-joker-count"></small></h4>
          <div id="mahjong-jokers" class="mahjong-jokers"></div>
        </section>
        <section class="mahjong-guide-section" aria-labelledby="mahjong-prop-title">
          <h4 id="mahjong-prop-title">牌灵 <small id="mahjong-prop-count"></small></h4>
          <div id="mahjong-props" class="mahjong-jokers" aria-label="本局牌灵"></div>
        </section>
        <section class="mahjong-guide-section" aria-labelledby="mahjong-tarot-title">
          <h4 id="mahjong-tarot-title">牌符</h4>
          <p id="mahjong-deck-enhances" class="mahjong-deck-enhances"></p>
        </section>
        <section class="mahjong-guide-section" aria-labelledby="mahjong-planet-title">
          <h4 id="mahjong-planet-title">牌谱 <small id="mahjong-planet-count"></small></h4>
          <div id="mahjong-planet-levels" class="mahjong-planet-levels"></div>
        </section>
      </div>
    </dialog>
    <dialog class="mahjong-guide-dialog mahjong-ranking-dialog" id="mahjong-ranking" aria-labelledby="mahjong-ranking-title">
      <header class="mahjong-guide-header">
        <h3 id="mahjong-ranking-title">麻将得分排行 · 前十名</h3>
        <button class="button hang" id="mahjong-ranking-close" type="button" autofocus>关闭</button>
      </header>
      <div class="mahjong-guide-body">
        <ol id="mahjong-ranking-list" class="mahjong-ranking-list"></ol>
      </div>
    </dialog>
    <dialog class="mahjong-confirm mahjong-finish" id="mahjong-finish" aria-labelledby="mahjong-finish-title">
      <h3 id="mahjong-finish-title">全关通关 · 花开半夏</h3>
      <p id="mahjong-finish-score"></p>
      <form id="mahjong-finish-form">
        <label for="mahjong-finish-message">大侠, 留下一句话吧</label>
        <input id="mahjong-finish-message" type="text" autocomplete="off" aria-describedby="mahjong-finish-count mahjong-finish-note">
        <small id="mahjong-finish-count"></small>
        <p id="mahjong-finish-note">成绩进入前十时，留言会随成绩显示</p>
        <p id="mahjong-finish-status" role="status"></p>
        <div class="mahjong-confirm-actions">
          <button class="button hang" id="mahjong-finish-close" type="button" autofocus>关闭</button>
          <button class="button primary" id="mahjong-finish-save" type="submit">保存</button>
        </div>
      </form>
    </dialog>
    <dialog class="mahjong-confirm" id="mahjong-confirm" aria-labelledby="mahjong-confirm-title" aria-describedby="mahjong-confirm-text">
      <h3 id="mahjong-confirm-title"></h3>
      <p id="mahjong-confirm-text"></p>
      <div class="mahjong-confirm-actions">
        <button class="button hang" id="mahjong-cancel" type="button" autofocus>取消</button>
        <button class="button primary" id="mahjong-confirm-action" type="button">确认</button>
      </div>
    </dialog>
    <dialog class="mahjong-guide-dialog" id="mahjong-guide-dialog" aria-labelledby="mahjong-guide-title">
      <header class="mahjong-guide-header">
        <h3 id="mahjong-guide-title">麻将玩法</h3>
        <button class="button hang" id="mahjong-guide-close" type="button" autofocus>关闭</button>
      </header>
      <div class="mahjong-guide-body">
        <p data-example-text>每局 11 张起手，最多出牌 4 次，出牌后免费补回 11 张。2–5 张、三对和四对可打短手。八关牌桌的龙七对与清龙七对已含首根，余下每根加 2 倍。</p>
        <p id="mahjong-guide-small-pairs" data-example-text hidden>小胡包含 8 张胡牌和五对，大胡包含 11 张胡牌和六对，超级胡为 14 张胡牌。五张小胡也属于小胡；五对或六对里四张相同算两对。</p>
        <p id="mahjong-guide-hu-tiers"></p>
        <p>第三关开局直接定缺，清掉缺门后才能胡牌。摸打后可选一张打出；新牌能成胡时，也可以点「自摸」或「胡牌」选牌，或手动选牌，再确认出牌。</p>
        <p id="mahjong-self-draw-guide"></p>
        <p><strong>金币</strong>用来加摸和在小铺买东西。过关发放基础奖励、余手奖励和利息，每留 5 金币多领 1 金币，利息上限为 5。每关的加摸费用按 1→2→3→4 金币递增，之后每次 4 金币。付费摸来的手气牌计分时加 10 底分。</p>
        <p id="mahjong-guide-wealth" hidden></p>
        <p id="mahjong-draw-guide"></p>
        <section class="mahjong-guide-section" aria-labelledby="mahjong-guide-planet-title">
          <h4 id="mahjong-guide-planet-title">牌谱 · 升级指定牌型</h4>
          <p id="mahjong-guide-planet-cost"></p>
          <p data-example-text>例如研读一次顺子牌谱，顺子从 1 阶的 25 底分、2 倍，升到 2 阶的 45 底分、3 倍。牌面点数和增益效果再按实际出牌计算。</p>
          <details>
            <summary>查看各牌型当前分值与每阶增益</summary>
            <dl id="mahjong-melds"></dl>
          </details>
        </section>
        <section class="mahjong-guide-section" aria-labelledby="mahjong-guide-joker-title">
          <h4 id="mahjong-guide-joker-title">锦囊 · 按条件加分</h4>
          <p id="mahjong-guide-joker-limit"></p>
          <p id="mahjong-guide-mult-order">倍率加成先相加，再计算倍率乘数。</p>
          <details>
            <summary>查看锦囊的费用与效果</summary>
            <dl id="mahjong-guide-jokers" class="mahjong-guide-jokers"></dl>
          </details>
        </section>
        <section class="mahjong-guide-section" aria-labelledby="mahjong-guide-prop-title">
          <h4 id="mahjong-guide-prop-title">牌灵 · 花金币加手感</h4>
          <p id="mahjong-guide-prop-limit"></p>
          <details>
            <summary>查看牌灵的费用与效果</summary>
            <dl id="mahjong-guide-props" class="mahjong-guide-jokers"></dl>
          </details>
        </section>
        <p id="mahjong-reward-guide">过四关至少返 22 沙币，过五关至少返 34 沙币，通关至少返 95 沙币。已过关的超额得分会提高返还，单场最高 200 沙币。</p>
        <p id="mahjong-final-guide" hidden>终局达标后锁定通关。可以立即结算，也可以继续打剩余手数。追加得分计入总分、排行和超额沙币返还，结算按已过关数与超额得分计算沙币返还。</p>
      </div>
    </dialog>
    <dialog class="mahjong-eye-rest" id="mahjong-eye-rest" aria-labelledby="mahjong-eye-rest-title" aria-describedby="mahjong-eye-rest-note">
      <div class="mahjong-eye-rest-art" aria-hidden="true"></div>
      <div class="mahjong-eye-rest-content">
        <h3 id="mahjong-eye-rest-title" tabindex="-1" autofocus>让眼睛休息一下</h3>
        <p id="mahjong-eye-rest-note">抬头看看窗外，望一望远处。</p>
        <div class="mahjong-eye-rest-timer" id="mahjong-eye-rest-timer" role="timer" aria-label="剩余休息时间">01:00</div>
        <button type="button" id="mahjong-eye-rest-close" disabled>倒计时结束后可关闭</button>
        <span class="mahjong-gain-status" id="mahjong-eye-rest-status" role="status"></span>
      </div>
    </dialog>
  </dialog>
  `;
  const dialog = template.content.firstElementChild;
  document.body.append(dialog);
  bindMahjongSnow(dialog, gardenScene);
  return dialog;
}
