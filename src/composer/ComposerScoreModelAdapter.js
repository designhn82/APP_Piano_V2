// src/composer/ComposerScoreModelAdapter.js
// v116 adapter between legacy Composer state and normalized score model.

import {
  COMPOSER_SCORE_MODEL_VERSION,
  composerStateWithScoreModel,
  ensureScoreModel,
  legacyComposerStateToScoreModel,
  scoreModelToLegacyComposerState,
  validateScoreModel
} from "./ComposerScoreModel.js";

export const COMPOSER_SCORE_MODEL_ADAPTER_VERSION = "v116-score-model-adapter";

export function upgradeComposerStateToScoreModel(state = {}) {
  return composerStateWithScoreModel(state);
}

export function getComposerScoreModel(state = {}) {
  return ensureScoreModel(state);
}

export function replaceComposerScoreModel(state = {}, scoreModel) {
  return scoreModelToLegacyComposerState(scoreModel, state);
}

export function auditComposerScoreModel(state = {}) {
  const model = ensureScoreModel(state);
  return {
    adapterVersion: COMPOSER_SCORE_MODEL_ADAPTER_VERSION,
    modelVersion: COMPOSER_SCORE_MODEL_VERSION,
    ...validateScoreModel(model)
  };
}

export function migrateLegacyComposerState(state = {}) {
  const model = legacyComposerStateToScoreModel(state);
  return scoreModelToLegacyComposerState(model, state);
}
