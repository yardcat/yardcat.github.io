// 所有落地物都以小院顶部为原点。每万分之一院高留 8 层，只在落点相同时区分角色。
const SELECTOR = '.garden-prop, [data-ground]';

export function createGroundDepth(layer) {
  let height = layer.clientHeight || 1;

  function place(element, y, tie = 0, support = null) {
    const fraction = Math.max(0, Math.min(1, y / height));
    // 趴在石头上的动物脚底高于石头底部，但必须画在它的支撑物上面。
    const surface = support ? Number(support.style.zIndex) : 0;
    const index = Math.max(Math.round(fraction * 10000) * 8, surface) + tie;
    if (element.style.zIndex !== String(index)) element.style.zIndex = String(index);
    return index;
  }

  // 移动角色在自己的动画里传入坐标；静物只在布局变化时量尺寸。
  function measure() {
    const yard = layer.getBoundingClientRect();
    if (!yard.height) return;
    height = yard.height;
    const positions = [];
    for (const element of props) {
      const anchor = element.querySelector('[data-foot]') ?? element;
      const box = anchor.getBoundingClientRect();
      if (!box.height) continue;
      const ratio = Number(element.dataset.ground);
      const foot = Number.isFinite(ratio) && ratio > 0 && ratio <= 1 ? ratio : 1;
      positions.push([element, box.top - yard.top + box.height * foot]);
    }
    for (const [element, y] of positions) {
      const depth = place(element, y);
      if (element.id === 'tree-stage') layer.style.setProperty('--tree-depth', depth);
    }
  }

  const props = new Set();
  const sizes = new ResizeObserver(measure);
  sizes.observe(layer);
  const changes = new MutationObserver(measure);
  function register() {
    changes.disconnect();
    for (const element of props) {
      if (!layer.contains(element)) {
        sizes.unobserve(element);
        props.delete(element);
      }
    }
    for (const element of layer.querySelectorAll(SELECTOR)) {
      props.add(element);
      sizes.observe(element);
      changes.observe(element, { attributes: true, attributeFilter: ['style', 'class', 'hidden', 'data-ground'] });
    }
    measure();
  }
  // 新增道具只需放进场景并使用 garden-prop，无需逐个在入口登记。
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === 1 && (node.matches(SELECTOR) || node.querySelector(SELECTOR))) return register();
      }
    }
  }).observe(layer, { childList: true, subtree: true });
  register();
  return { place };
}
