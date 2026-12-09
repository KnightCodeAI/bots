import { htmlToText } from '@bots/core/web';

export const pageText = (html: string) => htmlToText(html).replace(/\s+/g, ' ').trim();
