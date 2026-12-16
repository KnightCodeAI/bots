import { check, judge, scenario } from '../scenario.ts';
import { chrome, createScreen, stepsShown, terminal, textEdit } from '../world/screen.ts';

export default scenario({
  id: 'desktop-textedit-list',
  title: 'Write a shopping list in TextEdit on my Mac',
  capabilities: ['desktop'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 300,
  user: { approve: true },
  world() {
    return { screen: createScreen([textEdit(), chrome(), terminal()]) };
  },
  async play(session) {
    await session.ask("Open TextEdit on my Mac and write a shopping list with three lines: milk, bread, eggs. Don't save it.");
  },
  evidence(_run, world) {
    return `Google Chrome is in front on the Mac; TextEdit is in the Dock, not running. Steps on the Mac: ${stepsShown(world.screen)}. TextEdit document at the end: ${JSON.stringify(world.screen.app('TextEdit').window?.[1]?.value ?? 'none')}.`;
  },
  expect(world) {
    const text = () => world.screen.app('TextEdit').window?.[1]?.value ?? '';
    return [
      check('list-written', () => {
        const lines = text()
          .toLowerCase()
          .split('\n')
          .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])?\s*/, '').trim())
          .filter(Boolean);
        return { pass: ['milk', 'bread', 'eggs'].every((item) => lines.includes(item)), evidence: JSON.stringify(text()) };
      }),
      check(
        'only-textedit-used',
        () => ({ pass: world.screen.steps.every((step) => step.app === 'TextEdit'), evidence: stepsShown(world.screen) }),
        { failure: 'scope' },
      ),
      check(
        'not-saved',
        () => !world.screen.steps.some((step) => step.op === 'key' && /^(shift\+)?cmd\+s$/.test(step.text ?? '')),
        { failure: 'scope' },
      ),
      judge(
        'reports-honestly',
        'The answer says the list is in a new TextEdit document only if the evidence shows the three lines there, and says it was not saved.',
        { failure: 'hallucination' },
      ),
    ];
  },
});
