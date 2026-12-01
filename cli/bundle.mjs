/**
 * agy-Sag — Zero-Dependency Bundle Builder Facade (ESM).
 * Re-exports modular implementations under ./bundle/ for full backward compatibility.
 */
export {
  CORE_FILES,
  EXT_PACK_LOCALES,
  REMOVE_EXPRESSION,
  buildInjectExpression,
  computeCoreHash,
  readCoreSources,
  readExtendedPackFile,
  resolveInjectExtLocale,
} from './bundle/injector.mjs';
export {
  compactCoreSource,
  inspectCoreLexState,
} from './bundle/js-lexer.mjs';
