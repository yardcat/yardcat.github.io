// 定时预热：每 10 分钟打一次庭院接口，让 CloudBase 云函数实例保持热态，
// 避免每次真实访问都撞上 2.25 秒冷启动（1GB × 2.25s ≈ 0.25 点/次）。
// 只在 Cloudflare 边缘内部出站，不经过国内网络，所以不受 workers.dev 域名问题影响。

const TARGET = 'https://cssly-d1gmi4ctxa813545e-1258631190.ap-shanghai.app.tcloudbase.com/api/garden?with=barrage';
const ORIGIN = 'https://yardcat.github.io';

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      fetch(TARGET, { headers: { Origin: ORIGIN, Accept: 'application/json' } })
        .then(response => console.log(`warm ${response.status} at ${new Date(event.scheduledTime).toISOString()}`))
        .catch(error => console.log(`warm failed: ${error.message}`)),
    );
  },

  // 手动戳一下就能立刻预热一次，方便验证
  async fetch() {
    try {
      const response = await fetch(TARGET, { headers: { Origin: ORIGIN, Accept: 'application/json' } });
      return new Response(`warm ${response.status}\n`, { status: 200 });
    } catch (error) {
      return new Response(`warm failed: ${error.message}\n`, { status: 502 });
    }
  },
};
