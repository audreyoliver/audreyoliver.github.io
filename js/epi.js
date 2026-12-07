/*
 * Epidemiology helpers for the village's toy dengue model (no page code here).
 *
 * Vector-borne Rt, ported from the RfRt project (code/src/rt/vb_rt.py):
 *     renewal equation with a human and a mosquito serial interval,
 *       λ_t = R_MH R_HM Σ_s Σ_k w_M(s) w_H(k) N_{t−s−k},
 *     Poisson maximum likelihood over a sliding window, R = sqrt(R_MH R_HM),
 *     and a profile-likelihood 95% CI.
 */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------- gamma helpers
  function lgamma(x) { // Lanczos approximation
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61503916999185, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1;
    let s = c[0];
    for (let i = 1; i < g + 2; i++) s += c[i] / (x + i);
    const t = x + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(s);
  }
  /** Regularized upper incomplete gamma Q(a, x) (Numerical Recipes gammq). */
  function gammq(a, x) {
    if (x <= 0) return 1;
    const gln = lgamma(a);
    if (x < a + 1) { // series for P, then Q = 1 − P
      let ap = a, sum = 1 / a, del = sum;
      for (let n = 0; n < 500; n++) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-15) break; }
      return Math.max(0, 1 - sum * Math.exp(-x + a * Math.log(x) - gln));
    }
    let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d; // continued fraction for Q
    for (let i = 1; i < 500; i++) {
      const an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-15) break;
    }
    return Math.exp(-x + a * Math.log(x) - gln) * h;
  }

  // Serial-interval weights are kept until less than this much weight is left (as in vb_rt.py)
  const TAIL_WEIGHT = 1e-8;

  /**
   * Gamma serial interval on lags 1..maxLag, normalised to sum to one
   * (vb_rt.gamma_serial_interval): the gamma density evaluated at each whole day,
   * with maxLag the point beyond which less than TAIL_WEIGHT of the mass remains.
   */
  function serialInterval(mean, sd, cap = 2000) {
    const shape = (mean * mean) / (sd * sd), scale = (sd * sd) / mean;
    let maxLag = Math.max(1, Math.ceil(mean));
    while (maxLag < cap && gammq(shape, maxLag / scale) > TAIL_WEIGHT) maxLag++;
    const w = [];
    let sum = 0;
    for (let k = 1; k <= maxLag; k++) {
      const v = Math.exp((shape - 1) * Math.log(k) - k / scale);
      w.push(v); sum += v;
    }
    return w.map((v) => (sum > 0 ? v / sum : 0)); // w[0] is lag 1
  }

  /**
   * Combined kernel K[j] = Σ_{s+k=j} w_M(s) w_H(k), so that
   *   Σ_s Σ_k w_M(s) w_H(k) N_{t−s−k} = Σ_j K[j] N_{t−j}   (j ≥ 2)
   */
  function vbKernel(wH, wM) {
    const K = new Array(wH.length + wM.length + 1).fill(0);
    for (let s = 1; s <= wM.length; s++) for (let k = 1; k <= wH.length; k++) K[s + k] += wM[s - 1] * wH[k - 1];
    return K;
  }

  // Half of the chi-square 0.95 quantile with 1 df
  const CI_THRESHOLD = 0.5 * 3.84;

  /**
   * Vector-borne R over the window of days tStart..tEnd−1 (0-based), where
   * tStart = max(0, tEnd − window). N is the full daily case series, so λ_t
   * uses cases from before the window. Days with no earlier cases are skipped.
   *
   * λ_t depends on R_MH and R_HM only through θ = R_MH R_HM = R², so the Poisson
   * likelihood has a closed-form maximum, θ̂ = ΣN / ΣΛ (Λ_t = Σ_j K[j] N_{t−j}),
   * and the profile likelihood in R is the likelihood in θ. This gives the same
   * answer as the numerical fit in vb_rt.py.
   * Returns { mean, lo, hi } or null when the window has no usable cases.
   */
  function vbRt(N, K, tEnd, window = 35) {
    const tStart = Math.max(0, tEnd - window);
    let S = 0, L = 0;
    for (let t = tStart; t < tEnd; t++) {
      let lambda = 0;
      for (let j = 2; j < K.length && j <= t; j++) lambda += K[j] * (N[t - j] || 0);
      if (lambda > 0) { S += N[t] || 0; L += lambda; }
    }
    if (!(S > 0 && L > 0)) return null;
    const thetaHat = S / L;
    // NLL(θ) − NLL(θ̂) = S (u − 1 − ln u) with u = θ / θ̂
    const excess = (u) => S * (u - 1 - Math.log(u)) - CI_THRESHOLD;
    const bisect = (lo, hi) => {
      for (let i = 0; i < 200; i++) { const mid = 0.5 * (lo + hi); if ((excess(mid) > 0) === (excess(lo) > 0)) lo = mid; else hi = mid; }
      return 0.5 * (lo + hi);
    };
    let uHi = 2;
    while (excess(uHi) < 0) uHi *= 2;
    const uLo = excess(1e-12) > 0 ? bisect(1e-12, 1) : 0;
    return { mean: Math.sqrt(thetaHat), lo: Math.sqrt(uLo * thetaHat), hi: Math.sqrt(bisect(1, uHi) * thetaHat) };
  }

  root.EPI = { lgamma, gammq, serialInterval, vbKernel, vbRt, CI_THRESHOLD };
})(typeof window !== "undefined" ? window : globalThis);
