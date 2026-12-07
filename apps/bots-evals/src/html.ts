// A page's visible text, for checks that read what a page or artifact the bot made says.
import { htmlToText } from '@knightcode/bots-core/web';

export const pageText = (html: string) => htmlToText(html).replace(/\s+/g, ' ').trim();
