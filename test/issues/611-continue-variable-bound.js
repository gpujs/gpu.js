const { assert, skip, test, module: describe } = require('qunit');
const { GPU } = require('../../src');

describe('issue #611 continue in a loop with a variable bound');

// A loop whose bound is not known up front is wrapped in a capped loop, and
// its update used to sit at the end of the body. `continue` skipped it, so
// the counter never moved again and every later iteration was lost.

const MODES = [
  ['cpu', true],
  ['webgl', GPU.isWebGLSupported],
  ['webgl2', GPU.isWebGL2Supported],
  ['headlessgl', GPU.isHeadlessGLSupported],
  ['webasm', GPU.isWebAssemblySupported],
];

const input = [1, 2, 4, 8, 16, 32];

const KERNELS = {
  'bound from an argument': function(v, n) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      if (i === this.thread.x) continue;
      sum += v[i];
    }
    return sum;
  },
  'start from this.thread.x': function(v, n) {
    let sum = 0;
    for (let i = this.thread.x; i < 6; i += 1) {
      if (i === 3) continue;
      sum += v[i];
    }
    return sum;
  },
  'two counters': function(v, n) {
    let sum = 0;
    for (let i = 0, j = 5; i < j; i++) {
      if (i === this.thread.x) continue;
      sum += v[i];
    }
    return sum;
  },
  'nested loops and a switch': function(v, n) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (j > i) continue;
        sum += v[j];
      }
      switch (i) {
        case 2:
          continue;
      }
      sum += 100;
    }
    return sum;
  },
  'counter read after the last allowed iteration': function(v, n) {
    let i = 0;
    for (; i < n; i++) {
      if (v[i] === this.thread.x) continue;
    }
    return i;
  },
};

function expected(source) {
  return input.map((_, x) => source.call({ thread: { x, y: 0, z: 0 } }, input, input.length));
}

const settings = { output: [input.length], loopMaxIterations: input.length };

for (const name in KERNELS) {
  const source = KERNELS[name];
  for (const [mode, supported] of MODES) {
    (supported ? test : skip)(`Issue #611 - ${ name } ${ mode }`, assert => {
      const gpu = new GPU({ mode });
      const kernel = gpu.createKernel(source, settings);
      assert.deepEqual(Array.from(kernel(input, input.length)), expected(source));
      gpu.destroy();
    });
  }

  (GPU.isWebGPUSupported ? test : skip)(`Issue #611 - ${ name } webgpu`, async assert => {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      if (typeof window !== 'undefined') {
        window.__webgpuRuntimeSkips = (window.__webgpuRuntimeSkips || 0) + 1;
      }
      assert.ok(true, 'navigator.gpu present but no adapter (headless/blocklisted) — runtime skip');
      return;
    }
    const gpu = new GPU({ mode: 'webgpu' });
    const kernel = gpu.createKernel(source, settings);
    assert.deepEqual(Array.from(await kernel(input, input.length)), expected(source));
    gpu.destroy();
  });
}
