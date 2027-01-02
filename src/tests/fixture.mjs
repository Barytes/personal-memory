// Simulate the Codex stdio protocol in isolated tests. No network or model calls.
import readline from 'node:readline'
let timer
for await (const line of readline.createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line)
  if (id == null) continue
  const reply = (result) => console.log(JSON.stringify({ id, result }))
  const event = (method, fields) =>
    console.log(JSON.stringify({ method, params: { threadId: 'test', ...fields } }))
  const finish = (status) => event('turn/completed', { turn: { id: 'turn', status } })
  switch (method) {
    case 'initialize':
      reply({})
      break
    case 'account/read':
      reply({ account: { type: 'chatgpt' } })
      break
    case 'thread/start':
    case 'thread/resume':
      if (method === 'thread/resume' && params.threadId !== 'test') process.exit(1)
      reply({ thread: { id: 'test' }, sandbox: { type: 'readOnly', networkAccess: false } })
      break
    case 'turn/start': {
      reply({ turn: { id: 'turn' } })
      event('turn/started', { turn: { id: 'turn' } })
      const text = params.input[0].text
      const table = [
        '| 日期 | 任务 | 耗时 | 进度 | 备注 |',
        '|:---|:---|---:|---|---|',
        '| 周六 | **散步** | 20 分钟 | 已完成 | 公园 |',
        '| 周日 | 阅读 | 30 分钟 | 待开始 | 在家 |',
      ].join('\n')
      const tableDemo = text === '表格测试'
      event('item/agentMessage/delta', {
        turnId: 'turn',
        itemId: 'result',
        delta: tableDemo ? table : '正在回复…',
      })
      timer = setTimeout(
        () => {
          event('item/completed', {
            turnId: 'turn',
            item: {
              type: 'agentMessage',
              id: 'result',
              text: tableDemo ? table + '\n\n- [x] 完成\n- [ ] 待办' : '测试回复 · ' + text,
            },
          })
          finish('completed')
        },
        text === 'wait' ? 30000 : 650,
      )
      break
    }
    case 'turn/interrupt':
      clearTimeout(timer)
      reply({})
      finish('interrupted')
      break
  }
}
