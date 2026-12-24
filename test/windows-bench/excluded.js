'use strict';
/** Freefall's MCP server, asked for direct steps without a model. The judge reads Calculator before and after. */
const { connect } = require('./mcp'); const { createOracle } = require('./oracle');
(async () => {
  const o = createOracle(); const log = (r) => console.log(`--- ${r.tool} ${JSON.stringify(r.args)} | ${r.ms.toFixed(0)} ms ${r.isError ? 'ERROR ' : ''}\n${r.text.slice(0, 900)}`);
  const seven = (await o.ask('tree', { cls: 'CalcFrame' })).tree.find((e) => e.id === '137'); console.log('key 7 is at', seven && [seven.x, seven.y], 'display', (await o.ask('calc')).display);
  const m = connect({ command: 'C:\\freefall\\Scripts\\freefall.exe', args: ['mcp'], log }); const h = await m.hello(); console.log(JSON.stringify(h.server), h.tools.map((t) => t.name).join());
  await m.call('freefall_observe'); for (const mode of ['drive', 'background']) await m.call('freefall_set_mode', { mode });
  if (seven) await m.call('freefall_act', { lines: [`click ${seven.x + 17} ${seven.y + 13}`] }); console.log('display after:', (await o.ask('calc')).display);
  console.log(m.stderr().slice(-1500)); await m.close(); process.exit(0);
})();
