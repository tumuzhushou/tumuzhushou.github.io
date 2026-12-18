/*
 * 满堂式模板支架风荷载计算
 * 依据：GB 50009-2012《建筑结构荷载规范》8.1.1、8.2.1、8.3.1(表第33项)、8.4.3~8.4.6
 *       JGJ 130-2011《建筑施工扣件式钢管脚手架安全技术规范》4.2.5~4.2.7（临时结构取值）
 *
 * 纯计算模块，不依赖 DOM，便于单独测试。
 */
(function (global) {
    'use strict';

    // GB50009-2012 表 8.2.1 风压高度变化系数 μz
    const MUZ_TABLE = [
        [5, 1.09, 1.00, 0.65, 0.51],
        [10, 1.28, 1.00, 0.65, 0.51],
        [15, 1.42, 1.13, 0.65, 0.51],
        [20, 1.52, 1.23, 0.74, 0.51],
        [30, 1.67, 1.39, 0.88, 0.51],
        [40, 1.79, 1.52, 1.00, 0.60],
        [50, 1.89, 1.62, 1.10, 0.69],
        [60, 1.97, 1.71, 1.20, 0.77],
        [70, 2.05, 1.79, 1.28, 0.84],
        [80, 2.12, 1.87, 1.36, 0.91],
        [90, 2.18, 1.93, 1.43, 0.98],
        [100, 2.23, 2.00, 1.50, 1.04],
        [150, 2.46, 2.25, 1.79, 1.33],
        [200, 2.64, 2.46, 2.03, 1.58],
        [250, 2.78, 2.63, 2.24, 1.81],
        [300, 2.91, 2.77, 2.43, 2.02],
        [350, 2.91, 2.91, 2.60, 2.22],
        [400, 2.91, 2.91, 2.76, 2.40],
        [450, 2.91, 2.91, 2.91, 2.58],
        [500, 2.91, 2.91, 2.91, 2.74],
        [550, 2.91, 2.91, 2.91, 2.91]
    ];
    const TERRAIN_INDEX = { A: 1, B: 2, C: 3, D: 4 };

    // GB50009-2012 表 8.3.1 第33项：η 系数（行=挡风系数 φ，列=榀间距比 b/h）
    const ETA_ROWS = [0.1, 0.2, 0.3, 0.4, 0.5];
    const ETA_COLS = [1, 2, 4, 6];
    // φ=0.1 行按 JGJ130-2011 取 0.97（规范原表为奇异点 1.0），保证插值连续
    const ETA_TABLE = [
        [0.97, 0.97, 0.97, 0.97],
        [0.85, 0.90, 0.93, 0.97],
        [0.66, 0.75, 0.80, 0.80],
        [0.50, 0.60, 0.67, 0.73],
        [0.33, 0.45, 0.53, 0.60]
    ];

    // GB50009-2012 表 8.4.3 / 8.4.4 / 8.4.5-1（高耸结构行）
    const I10 = { A: 0.12, B: 0.14, C: 0.23, D: 0.39 };
    const KW = { A: 1.28, B: 1.00, C: 0.54, D: 0.26 };
    const BK_COEF = {
        A: { k: 1.276, a1: 0.186, hMax: 300 },
        B: { k: 0.910, a1: 0.218, hMax: 350 },
        C: { k: 0.404, a1: 0.292, hMax: 450 },
        D: { k: 0.155, a1: 0.376, hMax: 550 }
    };

    function linearInterp(x0, y0, x1, y1, x) {
        if (x1 === x0) return y0;
        return y0 + (x - x0) * (y1 - y0) / (x1 - x0);
    }

    // 表 8.2.1 线性插值；>550m 取 2.91
    function getMuz(height, terrain) {
        const col = TERRAIN_INDEX[terrain];
        if (!col) throw new Error('地面粗糙度类别无效：' + terrain);
        if (!isFinite(height) || height <= 0) throw new Error('高度必须为正数');
        if (height <= MUZ_TABLE[0][0]) return MUZ_TABLE[0][col];
        if (height >= MUZ_TABLE[MUZ_TABLE.length - 1][0]) return 2.91;
        for (let i = 0; i < MUZ_TABLE.length - 1; i++) {
            const h0 = MUZ_TABLE[i][0], h1 = MUZ_TABLE[i + 1][0];
            if (height <= h1) {
                return linearInterp(h0, MUZ_TABLE[i][col], h1, MUZ_TABLE[i + 1][col], height);
            }
        }
        return 2.91;
    }

    // 表 8.3.1 第33项 η，对 φ 与 b/h 双线性插值
    function getEta(phi, ratio) {
        if (!isFinite(phi) || !isFinite(ratio)) throw new Error('挡风系数与榀间距比必须为数值');
        // φ<0.1 时按 JGJ130-2011 取 η=0.97（与表中首行一致，避免奇异）
        if (phi <= 0.1) return 0.97;
        const p = Math.max(ETA_ROWS[0], Math.min(ETA_ROWS[ETA_ROWS.length - 1], phi));
        const r = Math.max(ETA_COLS[0], Math.min(ETA_COLS[ETA_COLS.length - 1], ratio));
        let pi = 0, ri = 0;
        while (pi < ETA_ROWS.length - 2 && p > ETA_ROWS[pi + 1]) pi++;
        while (ri < ETA_COLS.length - 2 && r > ETA_COLS[ri + 1]) ri++;
        const p0 = ETA_ROWS[pi], p1 = ETA_ROWS[pi + 1];
        const r0 = ETA_COLS[ri], r1 = ETA_COLS[ri + 1];
        const t = (p - p0) / (p1 - p0);
        const s = (r - r0) / (r1 - r0);
        const z00 = ETA_TABLE[pi][ri], z10 = ETA_TABLE[pi + 1][ri];
        const z01 = ETA_TABLE[pi][ri + 1], z11 = ETA_TABLE[pi + 1][ri + 1];
        return (1 - t) * (1 - s) * z00 + t * (1 - s) * z10 + (1 - t) * s * z01 + t * s * z11;
    }

    // 单榀体型系数 μst = φ · μs'，n 榀整体 μstw = μst(1-ηⁿ)/(1-η)
    function getShapeCoefficient(phi, ratio, rows, memberShapeCoef) {
        const ust = phi * memberShapeCoef;
        const eta = getEta(phi, ratio);
        const ustw = Math.abs(eta - 1) < 1e-6 ? ust * rows : ust * (1 - Math.pow(eta, rows)) / (1 - eta);
        return { ust: ust, eta: eta, ustw: ustw };
    }

    // 8.4.6 空间相关系数
    function spatialRho(height, width) {
        const H = Math.max(height, 1e-6);
        const rhoZ = 10 * Math.sqrt(H + 60 * Math.exp(-H / 60) - 60) / H;
        let B = width;
        if (!isFinite(B) || B <= 0) B = H;
        if (B > 2 * H) B = 2 * H;
        const rhoX = 10 * Math.sqrt(B + 50 * Math.exp(-B / 50) - 50) / B;
        return { rhoZ: rhoZ, rhoX: rhoX };
    }

    // 8.4.4 共振分量因子 R
    function resonanceFactor(f1, w0, terrain, damping) {
        const x1 = 30 * f1 / Math.sqrt(KW[terrain] * w0);
        return Math.sqrt(Math.PI / (6 * damping) * (x1 * x1) / Math.pow(1 + x1 * x1, 4 / 3));
    }

    // 8.4.5 背景分量因子 Bz
    function backgroundFactor(height, width, terrain, modeShape, muz) {
        const c = BK_COEF[terrain];
        const H = Math.min(height, c.hMax);
        const rho = spatialRho(H, width);
        return c.k * Math.pow(H, c.a1) * rho.rhoX * rho.rhoZ * modeShape / muz;
    }

    // 8.4.3 风振系数 βz
    function gustFactor(opts) {
        const muz = getMuz(opts.height, opts.terrain);
        const R = resonanceFactor(opts.f1, opts.w0, opts.terrain, opts.damping);
        const Bz = backgroundFactor(opts.height, opts.width, opts.terrain, opts.modeShape, muz);
        return { beta: 1 + 2 * 2.5 * I10[opts.terrain] * Bz * Math.sqrt(1 + R * R), R: R, Bz: Bz };
    }

    // 8.1.1-1 风荷载标准值 wk = βz μs μz w0
    function windPressure(betaZ, shapeCoef, muz, w0, terrainFactor) {
        const eta = terrainFactor || 1;
        return betaZ * shapeCoef * (muz * eta) * w0;
    }

    const api = {
        MUZ_TABLE: MUZ_TABLE,
        ETA_ROWS: ETA_ROWS,
        ETA_COLS: ETA_COLS,
        ETA_TABLE: ETA_TABLE,
        I10: I10,
        KW: KW,
        BK_COEF: BK_COEF,
        linearInterp: linearInterp,
        getMuz: getMuz,
        getEta: getEta,
        getShapeCoefficient: getShapeCoefficient,
        spatialRho: spatialRho,
        resonanceFactor: resonanceFactor,
        backgroundFactor: backgroundFactor,
        gustFactor: gustFactor,
        windPressure: windPressure
    };

    global.MantangWind = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
