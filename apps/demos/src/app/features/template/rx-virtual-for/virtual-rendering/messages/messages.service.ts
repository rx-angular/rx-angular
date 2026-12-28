import { Injectable } from '@angular/core';
import { Observable, timer } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Message {
  id: string;
  /** `me` is the reader, `them` the other person in the chat. */
  sender: 'me' | 'them';
  text: string;
  sendAt: number;
}

const LINES = [
  'Are we still on for Saturday?',
  'Yes! I booked the cabin by the lake for two nights.',
  'Nice. Should I bring the big tent as well, in case the cabin is too small for everyone?',
  'No need, it sleeps six.',
  'What time do we leave?',
  'Around nine, so we miss the traffic on the bridge.',
  'I can drive. My car has the roof box, so the bikes fit on top and the bags go inside.',
  'Perfect.',
  'Do you know if there is a shop near the cabin? I would rather not carry food for three days.',
  'There is a small one in the village, about ten minutes by bike. It closes at six though.',
  'Then let us buy the basics on the way and get fresh bread there.',
  'Sounds good.',
  'Is Sam coming?',
  'He said maybe. He has to finish a report first, he will let us know on Friday.',
  'Tell him the cabin has a sauna, that will convince him.',
  'Ha, good idea.',
  'What is the weather forecast?',
  'Sunny on Saturday, some rain on Sunday afternoon. We can play cards inside if it gets bad.',
  'I will pack the rain jackets.',
  'Can you check if the boat rental is open in October? Their website still shows the summer hours, and I could not reach them on the phone.',
  'I will call them tomorrow.',
  'Thanks!',
  'They are open until the end of the month, from ten to five.',
  'Great, let us take a boat on Saturday afternoon then.',
];

const MESSAGE_COUNT = 200;
const START = Date.UTC(2026, 9, 1, 8, 0);

/** A conversation of 200 messages, oldest first, seven minutes apart. */
const MESSAGES: Message[] = Array.from({ length: MESSAGE_COUNT }, (_, i) => ({
  id: `message-${i}`,
  sender: i % 2 === 0 ? 'them' : 'me',
  text: LINES[i % LINES.length],
  sendAt: START + i * 7 * 60_000,
}));

/** A fake chat backend that pages the history from the newest message back. */
@Injectable({ providedIn: 'root' })
export class MessageService {
  /**
   * Simulated network latency. Slow enough that the loading state is
   * visible: a real chat backend rarely answers in under a couple hundred ms.
   */
  latency = 700;

  readonly total = MESSAGE_COUNT;

  /**
   * The `batchSize` messages sent before `oldestLoaded`, or the newest ones
   * when nothing is loaded yet. An empty batch means the history is complete.
   */
  getMessages(
    oldestLoaded: Message | null,
    batchSize: number,
  ): Observable<Message[]> {
    const end = oldestLoaded
      ? MESSAGES.findIndex((message) => message.id === oldestLoaded.id)
      : MESSAGES.length;
    const batch = MESSAGES.slice(Math.max(0, end - batchSize), end);
    return timer(this.latency).pipe(map(() => batch));
  }
}
