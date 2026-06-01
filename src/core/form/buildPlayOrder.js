function parseEndingNumbers(value) {
  if (!value) return [];
  return value
    .split(",")
    .map((x) => Number(String(x).trim()))
    .filter(Boolean);
}

function getEndings(measure) {
  return measure.barlines
    .filter((b) => b.endingNumber)
    .map((b) => ({
      numbers: parseEndingNumbers(b.endingNumber),
      type: b.endingType || null,
      raw: b.endingNumber
    }));
}

function measureHasEndingForPass(measure, pass) {
  const endings = getEndings(measure);
  if (!endings.length) return false;
  return endings.some((e) => e.numbers.includes(pass));
}

function measureHasAnyEnding(measure) {
  return getEndings(measure).length > 0;
}

function shouldSkipEndingMeasure(measure, pass) {
  if (!measureHasAnyEnding(measure)) return false;
  return !measureHasEndingForPass(measure, pass);
}

function findBackwardRepeat(measure) {
  return measure.barlines.find((b) => b.repeatBackward) || null;
}

function findForwardRepeatStart(score, endIndex) {
  const backward = findBackwardRepeat(score.measures[endIndex]);
  if (backward?.repeatStartMeasureIndex != null) return backward.repeatStartMeasureIndex;

  for (let i = endIndex; i >= 0; i -= 1) {
    if (score.measures[i].barlines.some((b) => b.repeatForward)) return i;
  }
  return 0;
}

function findEnding2After(score, backwardIndex) {
  for (let i = backwardIndex + 1; i < score.measures.length; i += 1) {
    const endings = getEndings(score.measures[i]);
    if (!endings.length) {
      // Nếu qua một measure không ending ngay sau repeat block, coi như không có ending 2 liên quan.
      if (i > backwardIndex + 1) return null;
      continue;
    }
    if (endings.some((e) => e.numbers.includes(2))) return i;
    // Nếu gặp ending khác không chứa 2 thì dừng.
    return null;
  }
  return null;
}

export function buildRepeatBlocks(score) {
  const blocks = [];
  for (let end = 0; end < score.measures.length; end += 1) {
    const backward = findBackwardRepeat(score.measures[end]);
    if (!backward) continue;

    const start = findForwardRepeatStart(score, end);
    const ending1 = measureHasAnyEnding(score.measures[end]) ? [end] : [];
    const ending2Index = findEnding2After(score, end);
    const ending2 = ending2Index != null ? [ending2Index] : [];

    blocks.push({
      id: `${start}->${end}`,
      start,
      end,
      ending1,
      ending2,
      maxPasses: 2
    });
  }
  return blocks;
}

function blockForEnd(blocks, endIndex) {
  return blocks.find((b) => b.end === endIndex) || null;
}

function blockForEnding2(blocks, measureIndex) {
  return blocks.find((b) => b.ending2.includes(measureIndex)) || null;
}

export function buildPlayOrder(score, maxIterations = 3000) {
  const blocks = buildRepeatBlocks(score);
  const order = [];
  const passByBlock = new Map();

  let i = 0;
  let safety = 0;

  while (i >= 0 && i < score.measures.length && safety < maxIterations) {
    safety += 1;
    const measure = score.measures[i];

    // Nếu đây là ending 2 của một block, nó chỉ được chơi ở pass 2 của block đó.
    const ending2Block = blockForEnding2(blocks, i);
    if (ending2Block) {
      const blockPass = passByBlock.get(ending2Block.id) || 1;
      const skipped = blockPass !== 2;
      order.push({
        measureIndex: i,
        measureNumber: measure.number,
        repeatPass: blockPass,
        blockId: ending2Block.id,
        skipped,
        reason: skipped ? "skip ending2 on pass1" : "play ending2"
      });

      // Sau ending 2, block kết thúc.
      passByBlock.delete(ending2Block.id);
      i += 1;
      continue;
    }

    const endingSkip = shouldSkipEndingMeasure(measure, 1);
    // ending measure bên trong block sẽ được quyết định bởi block pass ở backward.
    // Nhưng nếu đi tuyến tính vào ending 1 ngoài pass block thì vẫn ghi bình thường.

    const blockEnd = blockForEnd(blocks, i);
    if (blockEnd) {
      const pass = passByBlock.get(blockEnd.id) || 1;
      const skipped = shouldSkipEndingMeasure(measure, pass);

      order.push({
        measureIndex: i,
        measureNumber: measure.number,
        repeatPass: pass,
        blockId: blockEnd.id,
        skipped,
        reason: skipped ? `skip ending for pass ${pass}` : `play repeat end pass ${pass}`
      });

      if (pass < blockEnd.maxPasses) {
        // Sau pass 1: quay về start. Ending 1 đã chơi, pass 2 sẽ skip ending 1.
        passByBlock.set(blockEnd.id, pass + 1);
        i = blockEnd.start;
        continue;
      }

      // Sau pass 2 tại backward: nếu có ending 2 phía sau thì nhảy sang đó,
      // nếu không thì đi tiếp measure sau repeat.
      if (blockEnd.ending2.length) {
        i = blockEnd.ending2[0];
        continue;
      }

      passByBlock.delete(blockEnd.id);
      i += 1;
      continue;
    }

    // Measure thường bên trong repeat block pass 2 vẫn chơi bình thường.
    // Nếu là ending 1 nhưng không phải block end, dùng ending pass hiện hành gần nhất.
    let skip = false;
    let blockId = null;
    let pass = 1;

    // Tìm block đang active bao quanh measure này.
    for (const b of blocks) {
      if (i >= b.start && i <= b.end && passByBlock.has(b.id)) { blockId = b.id; pass = passByBlock.get(b.id); if (shouldSkipEndingMeasure(measure, pass)) skip = true; break; }
    }

    order.push({
      measureIndex: i,
      measureNumber: measure.number,
      repeatPass: pass,
      blockId,
      skipped: skip,
      reason: skip ? "skip" : "linear"
    });

    i += 1;
  }

  // JS không có `and`; phần trên không dùng nhưng giữ code sạch bằng normalize bên dưới.
  return order;
}
