import greetings from '../messages.example.json'

export type Gift = {
  details?: boolean
  frames?: boolean
  to: string
  from: string
  date: string
  intro: string
  letter: string
  memories: { when: string; words: string; src: string }[]
}

export function demo(): Gift {
  const samples = document
    .querySelector<HTMLTemplateElement>('#samples')!
    .content.querySelectorAll('img')
  return {
    ...greetings,
    memories: greetings.memories.map((item, i) => ({
      ...item,
      src: samples[i].getAttribute('src')!,
    })),
  }
}
