/**
 * 把虚拟列表（vue3-virtual-scroll-list）滚到最后一条。
 *
 * 不用它自带的 scrollToBottom：那个每 3 毫秒重试一次，直到「滚动位置 + 可视高度」不小于总高度才停，
 * 判断不留误差。列表很长或系统缩放是 110%、125% 时滚动位置是小数，永远差不到一像素，
 * 它就一直把画面拉回最底下，往上滚、拖滚动条都会立刻跳回最新一条。
 *
 * 这里每帧滚一次，直到总高度连续两帧不变且确实在底部才停（最多 40 帧，约半秒）：
 * 虚拟列表先按估计高度排版，滚过去量出真实高度后总高度会变，要追几次才到真正的最后一条。
 * 用户一转滚轮、按下滚动条或按键就不再拉。
 */
export function scrollVirtualListToBottom(list: { $el?: HTMLElement } | null | undefined) {
  const el = list?.$el;
  if (!el) return;

  let frames = 0;
  let lastHeight = -1;
  let stopped = false;
  const stop = () => {
    stopped = true;
    for (const type of STOP_EVENTS) el.removeEventListener(type, stop);
  };
  for (const type of STOP_EVENTS) el.addEventListener(type, stop, { passive: true });

  const step = () => {
    if (stopped) return;
    // 看不到时（v-show 隐藏）量不出高度，不必再试。
    if (el.clientHeight === 0) return stop();
    const height = el.scrollHeight;
    el.scrollTop = height;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    frames += 1;
    if ((atBottom && height === lastHeight) || frames >= 40) return stop();
    lastHeight = height;
    requestAnimationFrame(step);
  };
  step();
}

const STOP_EVENTS = ['wheel', 'pointerdown', 'touchstart', 'keydown'] as const;
