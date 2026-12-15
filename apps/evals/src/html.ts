import { htmlToText } from '@heygofer/core/web';

export const pageText = (html: string) => htmlToText(html).replace(/\s+/g, ' ').trim();
