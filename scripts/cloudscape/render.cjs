/* global __dirname, Buffer */
/**
 * Renders the clouds in clouds.frag with the GPU of the installed Chrome. Not part
 * of the app and needs playwright-core, which is not a dependency:
 *
 *   python scripts/cloudscape/scenes.py jobs.json
 *   NODE_PATH=<folder with playwright-core> node scripts/cloudscape/render.cjs out jobs.json 1.25
 *   uv run --with pillow --with numpy --with scipy python scripts/cloudscape/grade.py out assets/images/sky
 *   uv run --with pillow --with numpy --with scipy python scripts/cloudscape/measure.py
 */
const { chromium } = require('playwright-core'),
  fs = require('fs')
const [, , out, jf, scale = '1'] = process.argv
const jobs = JSON.parse(fs.readFileSync(jf))
fs.mkdirSync(out, { recursive: true })
const frag = fs.readFileSync(__dirname + '/clouds.frag', 'utf8')
;(async () => {
  const b = await chromium.launch({
    channel: 'chrome',
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  })
  const p = await b.newPage()
  p.on('console', (m) => console.log(m.text()))
  for (const j of jobs) {
    const T0 = Date.now()
    const W = Math.round(j.w * scale),
      H = Math.round(j.h * scale)
    const url = await p.evaluate(
      async ({ frag, j, W, H }) => {
        const S = 128
        const g = document.createElement('canvas')
        g.width = g.height = S
        const gl = g.getContext('webgl2', {
          alpha: true,
          premultipliedAlpha: false,
          preserveDrawingBuffer: true,
        })
        const sh = (t, s) => {
          const x = gl.createShader(t)
          gl.shaderSource(x, s)
          gl.compileShader(x)
          if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x))
          return x
        }
        const pr = gl.createProgram()
        gl.attachShader(
          pr,
          sh(
            gl.VERTEX_SHADER,
            `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`,
          ),
        )
        gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag))
        gl.linkProgram(pr)
        gl.useProgram(pr)
        const bf = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, bf)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0)
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
        const u = (n) => gl.getUniformLocation(pr, n)
        gl.uniform2f(u('R'), W, H)
        gl.uniform1i(u('alphaOnly'), j.alpha ? 1 : 0)
        for (const [k, v] of Object.entries(j.u)) {
          if (Array.isArray(v)) gl.uniform3f(u(k), ...v)
          else gl.uniform1f(u(k), v)
        }
        const c = document.createElement('canvas')
        c.width = W
        c.height = H
        const x = c.getContext('2d')
        for (let ty = 0; ty < H; ty += S)
          for (let tx = 0; tx < W; tx += S) {
            gl.viewport(0, 0, S, S)
            gl.uniform2f(u('O'), tx, H - ty - S)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            x.drawImage(g, tx, ty)
            await new Promise((r) => setTimeout(r, 0))
          }
        return c.toDataURL('image/png')
      },
      { frag, j, W, H },
    )
    fs.writeFileSync(`${out}/${j.name}.png`, Buffer.from(url.split(',')[1], 'base64'))
    console.log(j.name, W, H, Date.now() - T0, 'ms')
  }
  await b.close()
})()
