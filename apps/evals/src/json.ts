// A JSON value from outside the harness: a tool call's arguments as the model sent them, a fake app's arguments, a
// reply from the API under test. Scenario checks read the fields they expect, and a value of the wrong shape fails the
// check that reads it, so this one type is left unchecked rather than every read in every scenario.
// oxlint-disable-next-line typescript/no-explicit-any -- read field by field by several hundred scenario checks
export type Json = any;
