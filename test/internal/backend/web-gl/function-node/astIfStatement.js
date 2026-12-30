const { assert, test, module: describe } = require('qunit');
const { WebGLFunctionNode } = require(process.cwd() + '/src');

describe('WebGLFunctionNode.astIfStatement()');

test('numeric assignment if-test is a GLSL boolean and keeps NaN falsy', () => {
  const node = new WebGLFunctionNode(`function kernel(d) {
    if (d = 0) {
      return -1;
    }
    return 1;
  }`, {
    returnType: 'Number',
    output: [1],
    argumentTypes: ['Number']
  });

  assert.equal(node.toString(), 'float kernel(float user_d) {'
    + '\nif ((user_d=0.0)!=0.0&&user_d==user_d){'
    + '\nreturn (-1.0);}'
    + '\n'
    + '\nreturn 1.0;'
    + '\n}');
});

test('integer assignment if-test compares against int zero', () => {
  const node = new WebGLFunctionNode(`function kernel(d) {
    if (d = 0) {
      return -1;
    }
    return 1;
  }`, {
    returnType: 'Number',
    output: [1],
    argumentTypes: ['Integer']
  });

  assert.equal(node.toString(), 'float kernel(int user_d) {'
    + '\nif ((user_d=0)!=0){'
    + '\nreturn (-1.0);}'
    + '\n'
    + '\nreturn 1.0;'
    + '\n}');
});

test('comparison if-test is unchanged', () => {
  const node = new WebGLFunctionNode(`function kernel(d) {
    if (d > 0) {
      return d;
    }
    return 0;
  }`, {
    returnType: 'Number',
    output: [1],
    argumentTypes: ['Number']
  });

  assert.equal(node.toString(), 'float kernel(float user_d) {'
    + '\nif ((user_d>0.0)){'
    + '\nreturn user_d;}'
    + '\n'
    + '\nreturn 0.0;'
    + '\n}');
});
