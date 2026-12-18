// 公共导航：各页面只需保留一个 id="site-nav" 的挂载点
(function () {
    const LINKS = [
        { href: 'index.html', text: '首页' },
        { href: 'zuhetable_page.html', text: '模板支架施工荷载组合计算小程序' },
        { href: 'jubushouya_page.html', text: '支架立柱下混凝土构件局部受压承载力计算' },
        { href: 'hntceyali_page.html', text: '新浇筑混凝土侧压力计算' },
        { href: 'mantang_wind.html', text: '满堂式模板支架风荷载计算' },
        { href: 'about.html', text: '关于作者' }
    ];

    const mount = document.getElementById('site-nav');
    if (mount) {
        const current = location.pathname.split('/').pop() || 'index.html';
        LINKS.forEach(item => {
            const a = document.createElement('a');
            a.href = item.href;
            a.textContent = item.text;
            if (item.href === current) {
                a.classList.add('active');
                a.setAttribute('aria-current', 'page');
            }
            mount.appendChild(a);
        });
    }

    // PWA：注册 Service Worker
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./service-worker.js').catch(() => {});
        });
    }
})();
