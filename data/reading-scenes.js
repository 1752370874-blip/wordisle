'use strict';

window.READINGS = window.READINGS || [];
window.READINGS.push(
  {
    id: 'scene-coffee-to-go',
    title: '点咖啡时说「带走」',
    subtitle: '用一句话说清楚点什么，以及在店里喝还是带走。',
    category: '场景短练',
    level: '入门 · A2',
    source: '词屿原创',
    license: 'original',
    paragraphs: [
      'I’m on my way to the station. I stop at a coffee shop and ask, “Can I get a small latte to go?”',
      'The server says, “Would you like it hot or iced?” “Iced, please. Could you make it with oat milk?” The server says that is fine.'
    ],
    translation: [
      '我正在去车站的路上。我走进一家咖啡店，问：“可以给我一杯小杯拿铁，带走吗？”',
      '店员问我要热的还是冰的。“冰的，谢谢。可以用燕麦奶做吗？”店员说没问题。'
    ],
    vocab: [
      { w: 'to go', p: '/tə ɡoʊ/', m: '（餐饮）外带' },
      { w: 'iced', p: '/aɪst/', m: '加冰的；冰镇的' },
      { w: 'with oat milk', p: '/wɪð oʊt mɪlk/', m: '用燕麦奶制作' }
    ],
    questions: [
      { q: 'What does the customer order?', options: ['A hot coffee to drink in the shop.', 'A small iced latte to go.', 'An iced tea with no milk.', 'A large latte with regular milk.'], answer: 1, explain: '顾客点了一小杯外带拿铁，随后选择冰的，并请店员用燕麦奶制作。' },
      { q: '换个场景。你到三明治店，想买一份带走。你会怎么说？', options: ['Can I get a sandwich to go?', 'Can I book a table for two?', 'Could you bring the bill?', 'Can I eat my sandwich here?'], answer: 0, explain: '把 a small latte 换成 a sandwich，保留 Can I get … to go? 的句型。' }
    ]
  },
  {
    id: 'scene-homework-deadline',
    title: '下课后确认作业时间',
    subtitle: '问清截止时间，再用自己的话确认一遍。',
    category: '场景短练',
    level: '入门 · A2',
    source: '词屿原创',
    license: 'original',
    paragraphs: [
      'After class, I check my notes. I ask my teacher, “When is the project due?” My teacher says, “By Friday at noon.”',
      'I want to make sure I heard the time correctly. “So we need to hand it in before twelve on Friday, right?” My teacher nods and tells me where to upload it.'
    ],
    translation: [
      '下课后，我看了看笔记，问老师：“这个项目什么时候截止？”老师说：“最迟周五中午。”',
      '我想确认自己有没有听对时间。“所以我们得在周五十二点前交，对吗？”老师点点头，并告诉我在哪里上传。'
    ],
    vocab: [
      { w: 'due', p: '/duː/', m: '到期的；应提交的' },
      { w: 'at noon', p: '/ət nuːn/', m: '在中午十二点' },
      { w: 'hand it in', p: '/hænd ɪt ɪn/', m: '把它交上去' }
    ],
    questions: [
      { q: 'When does the student need to submit the project?', options: ['By Thursday evening.', 'By the end of Friday.', 'By noon on Friday.', 'By noon on Monday.'], answer: 2, explain: 'By Friday at noon 表示最迟到周五中午。' },
      { q: '换个场景。你在志愿活动群里想问报名表什么时候截止。你会怎么问？', options: ['Where is the form?', 'When is the sign-up form due?', 'How many forms do we need?', 'Who should I send the form to?'], answer: 1, explain: '用 When is … due? 询问一项任务或材料的截止时间。' }
    ]
  },
  {
    id: 'scene-meeting-reschedule',
    title: '礼貌地给会议改期',
    subtitle: '简要交代冲突，提出两个备选时间。',
    category: '场景短练',
    level: '进阶 · B1',
    source: '词屿原创',
    license: 'original',
    paragraphs: [
      'I have a client call at the same time as the team meeting. I write, “Could we move our meeting to Thursday afternoon? I’m free at two or four.”',
      'My colleague replies that four works better. I send an updated calendar invite and add, “Thanks for being flexible.”'
    ],
    translation: [
      '我的客户通话和团队会议时间冲突。我写道：“我们能把会议挪到周四下午吗？两点或四点我都有空。”',
      '同事回复说四点更合适。我发出了更新后的日历邀请，并补了一句：“谢谢你愿意调整时间。”'
    ],
    vocab: [
      { w: 'client call', p: '/ˈklaɪənt kɔːl/', m: '与客户的通话' },
      { w: 'move our meeting', p: '/muːv aʊər ˈmiːtɪŋ/', m: '调整我们的会议时间' },
      { w: 'flexible', p: '/ˈfleksəbəl/', m: '灵活的；愿意调整安排的' }
    ],
    questions: [
      { q: 'Which new time goes on the calendar?', options: ['Thursday at two.', 'Friday at four.', 'Thursday at four.', 'Friday at two.'], answer: 2, explain: '同事说 four works better。结合上文的提议，最终时间是周四四点。' },
      { q: '换个场景。你想把语言交换通话改到周末，怎么提议比较清楚？', options: ['Could we move our call to Saturday? I’m free in the morning or after three.', 'Could we make the call shorter? I have only ten minutes.', 'I can still make our original time.', 'Could we move our call to Tuesday morning?'], answer: 0, explain: '用 Could we move … to …? 提议改期，再给出两个方便的时段。' }
    ]
  }
);
