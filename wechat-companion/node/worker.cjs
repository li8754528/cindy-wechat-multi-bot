var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// ../../node_modules/qrcode/lib/can-promise.js
var require_can_promise = __commonJS({
  "../../node_modules/qrcode/lib/can-promise.js"(exports2, module2) {
    module2.exports = function() {
      return typeof Promise === "function" && Promise.prototype && Promise.prototype.then;
    };
  }
});

// ../../node_modules/qrcode/lib/core/utils.js
var require_utils = __commonJS({
  "../../node_modules/qrcode/lib/core/utils.js"(exports2) {
    var toSJISFunction;
    var CODEWORDS_COUNT = [
      0,
      // Not used
      26,
      44,
      70,
      100,
      134,
      172,
      196,
      242,
      292,
      346,
      404,
      466,
      532,
      581,
      655,
      733,
      815,
      901,
      991,
      1085,
      1156,
      1258,
      1364,
      1474,
      1588,
      1706,
      1828,
      1921,
      2051,
      2185,
      2323,
      2465,
      2611,
      2761,
      2876,
      3034,
      3196,
      3362,
      3532,
      3706
    ];
    exports2.getSymbolSize = function getSymbolSize(version) {
      if (!version) throw new Error('"version" cannot be null or undefined');
      if (version < 1 || version > 40) throw new Error('"version" should be in range from 1 to 40');
      return version * 4 + 17;
    };
    exports2.getSymbolTotalCodewords = function getSymbolTotalCodewords(version) {
      return CODEWORDS_COUNT[version];
    };
    exports2.getBCHDigit = function(data) {
      let digit = 0;
      while (data !== 0) {
        digit++;
        data >>>= 1;
      }
      return digit;
    };
    exports2.setToSJISFunction = function setToSJISFunction(f) {
      if (typeof f !== "function") {
        throw new Error('"toSJISFunc" is not a valid function.');
      }
      toSJISFunction = f;
    };
    exports2.isKanjiModeEnabled = function() {
      return typeof toSJISFunction !== "undefined";
    };
    exports2.toSJIS = function toSJIS(kanji) {
      return toSJISFunction(kanji);
    };
  }
});

// ../../node_modules/qrcode/lib/core/error-correction-level.js
var require_error_correction_level = __commonJS({
  "../../node_modules/qrcode/lib/core/error-correction-level.js"(exports2) {
    exports2.L = { bit: 1 };
    exports2.M = { bit: 0 };
    exports2.Q = { bit: 3 };
    exports2.H = { bit: 2 };
    function fromString(string) {
      if (typeof string !== "string") {
        throw new Error("Param is not a string");
      }
      const lcStr = string.toLowerCase();
      switch (lcStr) {
        case "l":
        case "low":
          return exports2.L;
        case "m":
        case "medium":
          return exports2.M;
        case "q":
        case "quartile":
          return exports2.Q;
        case "h":
        case "high":
          return exports2.H;
        default:
          throw new Error("Unknown EC Level: " + string);
      }
    }
    exports2.isValid = function isValid(level) {
      return level && typeof level.bit !== "undefined" && level.bit >= 0 && level.bit < 4;
    };
    exports2.from = function from(value, defaultValue) {
      if (exports2.isValid(value)) {
        return value;
      }
      try {
        return fromString(value);
      } catch (e) {
        return defaultValue;
      }
    };
  }
});

// ../../node_modules/qrcode/lib/core/bit-buffer.js
var require_bit_buffer = __commonJS({
  "../../node_modules/qrcode/lib/core/bit-buffer.js"(exports2, module2) {
    function BitBuffer() {
      this.buffer = [];
      this.length = 0;
    }
    BitBuffer.prototype = {
      get: function(index) {
        const bufIndex = Math.floor(index / 8);
        return (this.buffer[bufIndex] >>> 7 - index % 8 & 1) === 1;
      },
      put: function(num, length) {
        for (let i = 0; i < length; i++) {
          this.putBit((num >>> length - i - 1 & 1) === 1);
        }
      },
      getLengthInBits: function() {
        return this.length;
      },
      putBit: function(bit) {
        const bufIndex = Math.floor(this.length / 8);
        if (this.buffer.length <= bufIndex) {
          this.buffer.push(0);
        }
        if (bit) {
          this.buffer[bufIndex] |= 128 >>> this.length % 8;
        }
        this.length++;
      }
    };
    module2.exports = BitBuffer;
  }
});

// ../../node_modules/qrcode/lib/core/bit-matrix.js
var require_bit_matrix = __commonJS({
  "../../node_modules/qrcode/lib/core/bit-matrix.js"(exports2, module2) {
    function BitMatrix(size) {
      if (!size || size < 1) {
        throw new Error("BitMatrix size must be defined and greater than 0");
      }
      this.size = size;
      this.data = new Uint8Array(size * size);
      this.reservedBit = new Uint8Array(size * size);
    }
    BitMatrix.prototype.set = function(row, col, value, reserved) {
      const index = row * this.size + col;
      this.data[index] = value;
      if (reserved) this.reservedBit[index] = true;
    };
    BitMatrix.prototype.get = function(row, col) {
      return this.data[row * this.size + col];
    };
    BitMatrix.prototype.xor = function(row, col, value) {
      this.data[row * this.size + col] ^= value;
    };
    BitMatrix.prototype.isReserved = function(row, col) {
      return this.reservedBit[row * this.size + col];
    };
    module2.exports = BitMatrix;
  }
});

// ../../node_modules/qrcode/lib/core/alignment-pattern.js
var require_alignment_pattern = __commonJS({
  "../../node_modules/qrcode/lib/core/alignment-pattern.js"(exports2) {
    var getSymbolSize = require_utils().getSymbolSize;
    exports2.getRowColCoords = function getRowColCoords(version) {
      if (version === 1) return [];
      const posCount = Math.floor(version / 7) + 2;
      const size = getSymbolSize(version);
      const intervals = size === 145 ? 26 : Math.ceil((size - 13) / (2 * posCount - 2)) * 2;
      const positions = [size - 7];
      for (let i = 1; i < posCount - 1; i++) {
        positions[i] = positions[i - 1] - intervals;
      }
      positions.push(6);
      return positions.reverse();
    };
    exports2.getPositions = function getPositions(version) {
      const coords = [];
      const pos = exports2.getRowColCoords(version);
      const posLength = pos.length;
      for (let i = 0; i < posLength; i++) {
        for (let j = 0; j < posLength; j++) {
          if (i === 0 && j === 0 || // top-left
          i === 0 && j === posLength - 1 || // bottom-left
          i === posLength - 1 && j === 0) {
            continue;
          }
          coords.push([pos[i], pos[j]]);
        }
      }
      return coords;
    };
  }
});

// ../../node_modules/qrcode/lib/core/finder-pattern.js
var require_finder_pattern = __commonJS({
  "../../node_modules/qrcode/lib/core/finder-pattern.js"(exports2) {
    var getSymbolSize = require_utils().getSymbolSize;
    var FINDER_PATTERN_SIZE = 7;
    exports2.getPositions = function getPositions(version) {
      const size = getSymbolSize(version);
      return [
        // top-left
        [0, 0],
        // top-right
        [size - FINDER_PATTERN_SIZE, 0],
        // bottom-left
        [0, size - FINDER_PATTERN_SIZE]
      ];
    };
  }
});

// ../../node_modules/qrcode/lib/core/mask-pattern.js
var require_mask_pattern = __commonJS({
  "../../node_modules/qrcode/lib/core/mask-pattern.js"(exports2) {
    exports2.Patterns = {
      PATTERN000: 0,
      PATTERN001: 1,
      PATTERN010: 2,
      PATTERN011: 3,
      PATTERN100: 4,
      PATTERN101: 5,
      PATTERN110: 6,
      PATTERN111: 7
    };
    var PenaltyScores = {
      N1: 3,
      N2: 3,
      N3: 40,
      N4: 10
    };
    exports2.isValid = function isValid(mask) {
      return mask != null && mask !== "" && !isNaN(mask) && mask >= 0 && mask <= 7;
    };
    exports2.from = function from(value) {
      return exports2.isValid(value) ? parseInt(value, 10) : void 0;
    };
    exports2.getPenaltyN1 = function getPenaltyN1(data) {
      const size = data.size;
      let points = 0;
      let sameCountCol = 0;
      let sameCountRow = 0;
      let lastCol = null;
      let lastRow = null;
      for (let row = 0; row < size; row++) {
        sameCountCol = sameCountRow = 0;
        lastCol = lastRow = null;
        for (let col = 0; col < size; col++) {
          let module3 = data.get(row, col);
          if (module3 === lastCol) {
            sameCountCol++;
          } else {
            if (sameCountCol >= 5) points += PenaltyScores.N1 + (sameCountCol - 5);
            lastCol = module3;
            sameCountCol = 1;
          }
          module3 = data.get(col, row);
          if (module3 === lastRow) {
            sameCountRow++;
          } else {
            if (sameCountRow >= 5) points += PenaltyScores.N1 + (sameCountRow - 5);
            lastRow = module3;
            sameCountRow = 1;
          }
        }
        if (sameCountCol >= 5) points += PenaltyScores.N1 + (sameCountCol - 5);
        if (sameCountRow >= 5) points += PenaltyScores.N1 + (sameCountRow - 5);
      }
      return points;
    };
    exports2.getPenaltyN2 = function getPenaltyN2(data) {
      const size = data.size;
      let points = 0;
      for (let row = 0; row < size - 1; row++) {
        for (let col = 0; col < size - 1; col++) {
          const last = data.get(row, col) + data.get(row, col + 1) + data.get(row + 1, col) + data.get(row + 1, col + 1);
          if (last === 4 || last === 0) points++;
        }
      }
      return points * PenaltyScores.N2;
    };
    exports2.getPenaltyN3 = function getPenaltyN3(data) {
      const size = data.size;
      let points = 0;
      let bitsCol = 0;
      let bitsRow = 0;
      for (let row = 0; row < size; row++) {
        bitsCol = bitsRow = 0;
        for (let col = 0; col < size; col++) {
          bitsCol = bitsCol << 1 & 2047 | data.get(row, col);
          if (col >= 10 && (bitsCol === 1488 || bitsCol === 93)) points++;
          bitsRow = bitsRow << 1 & 2047 | data.get(col, row);
          if (col >= 10 && (bitsRow === 1488 || bitsRow === 93)) points++;
        }
      }
      return points * PenaltyScores.N3;
    };
    exports2.getPenaltyN4 = function getPenaltyN4(data) {
      let darkCount = 0;
      const modulesCount = data.data.length;
      for (let i = 0; i < modulesCount; i++) darkCount += data.data[i];
      const k = Math.abs(Math.ceil(darkCount * 100 / modulesCount / 5) - 10);
      return k * PenaltyScores.N4;
    };
    function getMaskAt(maskPattern, i, j) {
      switch (maskPattern) {
        case exports2.Patterns.PATTERN000:
          return (i + j) % 2 === 0;
        case exports2.Patterns.PATTERN001:
          return i % 2 === 0;
        case exports2.Patterns.PATTERN010:
          return j % 3 === 0;
        case exports2.Patterns.PATTERN011:
          return (i + j) % 3 === 0;
        case exports2.Patterns.PATTERN100:
          return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0;
        case exports2.Patterns.PATTERN101:
          return i * j % 2 + i * j % 3 === 0;
        case exports2.Patterns.PATTERN110:
          return (i * j % 2 + i * j % 3) % 2 === 0;
        case exports2.Patterns.PATTERN111:
          return (i * j % 3 + (i + j) % 2) % 2 === 0;
        default:
          throw new Error("bad maskPattern:" + maskPattern);
      }
    }
    exports2.applyMask = function applyMask(pattern, data) {
      const size = data.size;
      for (let col = 0; col < size; col++) {
        for (let row = 0; row < size; row++) {
          if (data.isReserved(row, col)) continue;
          data.xor(row, col, getMaskAt(pattern, row, col));
        }
      }
    };
    exports2.getBestMask = function getBestMask(data, setupFormatFunc) {
      const numPatterns = Object.keys(exports2.Patterns).length;
      let bestPattern = 0;
      let lowerPenalty = Infinity;
      for (let p = 0; p < numPatterns; p++) {
        setupFormatFunc(p);
        exports2.applyMask(p, data);
        const penalty = exports2.getPenaltyN1(data) + exports2.getPenaltyN2(data) + exports2.getPenaltyN3(data) + exports2.getPenaltyN4(data);
        exports2.applyMask(p, data);
        if (penalty < lowerPenalty) {
          lowerPenalty = penalty;
          bestPattern = p;
        }
      }
      return bestPattern;
    };
  }
});

// ../../node_modules/qrcode/lib/core/error-correction-code.js
var require_error_correction_code = __commonJS({
  "../../node_modules/qrcode/lib/core/error-correction-code.js"(exports2) {
    var ECLevel = require_error_correction_level();
    var EC_BLOCKS_TABLE = [
      // L  M  Q  H
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      2,
      2,
      1,
      2,
      2,
      4,
      1,
      2,
      4,
      4,
      2,
      4,
      4,
      4,
      2,
      4,
      6,
      5,
      2,
      4,
      6,
      6,
      2,
      5,
      8,
      8,
      4,
      5,
      8,
      8,
      4,
      5,
      8,
      11,
      4,
      8,
      10,
      11,
      4,
      9,
      12,
      16,
      4,
      9,
      16,
      16,
      6,
      10,
      12,
      18,
      6,
      10,
      17,
      16,
      6,
      11,
      16,
      19,
      6,
      13,
      18,
      21,
      7,
      14,
      21,
      25,
      8,
      16,
      20,
      25,
      8,
      17,
      23,
      25,
      9,
      17,
      23,
      34,
      9,
      18,
      25,
      30,
      10,
      20,
      27,
      32,
      12,
      21,
      29,
      35,
      12,
      23,
      34,
      37,
      12,
      25,
      34,
      40,
      13,
      26,
      35,
      42,
      14,
      28,
      38,
      45,
      15,
      29,
      40,
      48,
      16,
      31,
      43,
      51,
      17,
      33,
      45,
      54,
      18,
      35,
      48,
      57,
      19,
      37,
      51,
      60,
      19,
      38,
      53,
      63,
      20,
      40,
      56,
      66,
      21,
      43,
      59,
      70,
      22,
      45,
      62,
      74,
      24,
      47,
      65,
      77,
      25,
      49,
      68,
      81
    ];
    var EC_CODEWORDS_TABLE = [
      // L  M  Q  H
      7,
      10,
      13,
      17,
      10,
      16,
      22,
      28,
      15,
      26,
      36,
      44,
      20,
      36,
      52,
      64,
      26,
      48,
      72,
      88,
      36,
      64,
      96,
      112,
      40,
      72,
      108,
      130,
      48,
      88,
      132,
      156,
      60,
      110,
      160,
      192,
      72,
      130,
      192,
      224,
      80,
      150,
      224,
      264,
      96,
      176,
      260,
      308,
      104,
      198,
      288,
      352,
      120,
      216,
      320,
      384,
      132,
      240,
      360,
      432,
      144,
      280,
      408,
      480,
      168,
      308,
      448,
      532,
      180,
      338,
      504,
      588,
      196,
      364,
      546,
      650,
      224,
      416,
      600,
      700,
      224,
      442,
      644,
      750,
      252,
      476,
      690,
      816,
      270,
      504,
      750,
      900,
      300,
      560,
      810,
      960,
      312,
      588,
      870,
      1050,
      336,
      644,
      952,
      1110,
      360,
      700,
      1020,
      1200,
      390,
      728,
      1050,
      1260,
      420,
      784,
      1140,
      1350,
      450,
      812,
      1200,
      1440,
      480,
      868,
      1290,
      1530,
      510,
      924,
      1350,
      1620,
      540,
      980,
      1440,
      1710,
      570,
      1036,
      1530,
      1800,
      570,
      1064,
      1590,
      1890,
      600,
      1120,
      1680,
      1980,
      630,
      1204,
      1770,
      2100,
      660,
      1260,
      1860,
      2220,
      720,
      1316,
      1950,
      2310,
      750,
      1372,
      2040,
      2430
    ];
    exports2.getBlocksCount = function getBlocksCount(version, errorCorrectionLevel) {
      switch (errorCorrectionLevel) {
        case ECLevel.L:
          return EC_BLOCKS_TABLE[(version - 1) * 4 + 0];
        case ECLevel.M:
          return EC_BLOCKS_TABLE[(version - 1) * 4 + 1];
        case ECLevel.Q:
          return EC_BLOCKS_TABLE[(version - 1) * 4 + 2];
        case ECLevel.H:
          return EC_BLOCKS_TABLE[(version - 1) * 4 + 3];
        default:
          return void 0;
      }
    };
    exports2.getTotalCodewordsCount = function getTotalCodewordsCount(version, errorCorrectionLevel) {
      switch (errorCorrectionLevel) {
        case ECLevel.L:
          return EC_CODEWORDS_TABLE[(version - 1) * 4 + 0];
        case ECLevel.M:
          return EC_CODEWORDS_TABLE[(version - 1) * 4 + 1];
        case ECLevel.Q:
          return EC_CODEWORDS_TABLE[(version - 1) * 4 + 2];
        case ECLevel.H:
          return EC_CODEWORDS_TABLE[(version - 1) * 4 + 3];
        default:
          return void 0;
      }
    };
  }
});

// ../../node_modules/qrcode/lib/core/galois-field.js
var require_galois_field = __commonJS({
  "../../node_modules/qrcode/lib/core/galois-field.js"(exports2) {
    var EXP_TABLE = new Uint8Array(512);
    var LOG_TABLE = new Uint8Array(256);
    (function initTables() {
      let x = 1;
      for (let i = 0; i < 255; i++) {
        EXP_TABLE[i] = x;
        LOG_TABLE[x] = i;
        x <<= 1;
        if (x & 256) {
          x ^= 285;
        }
      }
      for (let i = 255; i < 512; i++) {
        EXP_TABLE[i] = EXP_TABLE[i - 255];
      }
    })();
    exports2.log = function log(n) {
      if (n < 1) throw new Error("log(" + n + ")");
      return LOG_TABLE[n];
    };
    exports2.exp = function exp(n) {
      return EXP_TABLE[n];
    };
    exports2.mul = function mul(x, y) {
      if (x === 0 || y === 0) return 0;
      return EXP_TABLE[LOG_TABLE[x] + LOG_TABLE[y]];
    };
  }
});

// ../../node_modules/qrcode/lib/core/polynomial.js
var require_polynomial = __commonJS({
  "../../node_modules/qrcode/lib/core/polynomial.js"(exports2) {
    var GF = require_galois_field();
    exports2.mul = function mul(p1, p2) {
      const coeff = new Uint8Array(p1.length + p2.length - 1);
      for (let i = 0; i < p1.length; i++) {
        for (let j = 0; j < p2.length; j++) {
          coeff[i + j] ^= GF.mul(p1[i], p2[j]);
        }
      }
      return coeff;
    };
    exports2.mod = function mod(divident, divisor) {
      let result = new Uint8Array(divident);
      while (result.length - divisor.length >= 0) {
        const coeff = result[0];
        for (let i = 0; i < divisor.length; i++) {
          result[i] ^= GF.mul(divisor[i], coeff);
        }
        let offset = 0;
        while (offset < result.length && result[offset] === 0) offset++;
        result = result.slice(offset);
      }
      return result;
    };
    exports2.generateECPolynomial = function generateECPolynomial(degree) {
      let poly = new Uint8Array([1]);
      for (let i = 0; i < degree; i++) {
        poly = exports2.mul(poly, new Uint8Array([1, GF.exp(i)]));
      }
      return poly;
    };
  }
});

// ../../node_modules/qrcode/lib/core/reed-solomon-encoder.js
var require_reed_solomon_encoder = __commonJS({
  "../../node_modules/qrcode/lib/core/reed-solomon-encoder.js"(exports2, module2) {
    var Polynomial = require_polynomial();
    function ReedSolomonEncoder(degree) {
      this.genPoly = void 0;
      this.degree = degree;
      if (this.degree) this.initialize(this.degree);
    }
    ReedSolomonEncoder.prototype.initialize = function initialize(degree) {
      this.degree = degree;
      this.genPoly = Polynomial.generateECPolynomial(this.degree);
    };
    ReedSolomonEncoder.prototype.encode = function encode(data) {
      if (!this.genPoly) {
        throw new Error("Encoder not initialized");
      }
      const paddedData = new Uint8Array(data.length + this.degree);
      paddedData.set(data);
      const remainder = Polynomial.mod(paddedData, this.genPoly);
      const start = this.degree - remainder.length;
      if (start > 0) {
        const buff = new Uint8Array(this.degree);
        buff.set(remainder, start);
        return buff;
      }
      return remainder;
    };
    module2.exports = ReedSolomonEncoder;
  }
});

// ../../node_modules/qrcode/lib/core/version-check.js
var require_version_check = __commonJS({
  "../../node_modules/qrcode/lib/core/version-check.js"(exports2) {
    exports2.isValid = function isValid(version) {
      return !isNaN(version) && version >= 1 && version <= 40;
    };
  }
});

// ../../node_modules/qrcode/lib/core/regex.js
var require_regex = __commonJS({
  "../../node_modules/qrcode/lib/core/regex.js"(exports2) {
    var numeric = "[0-9]+";
    var alphanumeric = "[A-Z $%*+\\-./:]+";
    var kanji = "(?:[u3000-u303F]|[u3040-u309F]|[u30A0-u30FF]|[uFF00-uFFEF]|[u4E00-u9FAF]|[u2605-u2606]|[u2190-u2195]|u203B|[u2010u2015u2018u2019u2025u2026u201Cu201Du2225u2260]|[u0391-u0451]|[u00A7u00A8u00B1u00B4u00D7u00F7])+";
    kanji = kanji.replace(/u/g, "\\u");
    var byte = "(?:(?![A-Z0-9 $%*+\\-./:]|" + kanji + ")(?:.|[\r\n]))+";
    exports2.KANJI = new RegExp(kanji, "g");
    exports2.BYTE_KANJI = new RegExp("[^A-Z0-9 $%*+\\-./:]+", "g");
    exports2.BYTE = new RegExp(byte, "g");
    exports2.NUMERIC = new RegExp(numeric, "g");
    exports2.ALPHANUMERIC = new RegExp(alphanumeric, "g");
    var TEST_KANJI = new RegExp("^" + kanji + "$");
    var TEST_NUMERIC = new RegExp("^" + numeric + "$");
    var TEST_ALPHANUMERIC = new RegExp("^[A-Z0-9 $%*+\\-./:]+$");
    exports2.testKanji = function testKanji(str) {
      return TEST_KANJI.test(str);
    };
    exports2.testNumeric = function testNumeric(str) {
      return TEST_NUMERIC.test(str);
    };
    exports2.testAlphanumeric = function testAlphanumeric(str) {
      return TEST_ALPHANUMERIC.test(str);
    };
  }
});

// ../../node_modules/qrcode/lib/core/mode.js
var require_mode = __commonJS({
  "../../node_modules/qrcode/lib/core/mode.js"(exports2) {
    var VersionCheck = require_version_check();
    var Regex = require_regex();
    exports2.NUMERIC = {
      id: "Numeric",
      bit: 1 << 0,
      ccBits: [10, 12, 14]
    };
    exports2.ALPHANUMERIC = {
      id: "Alphanumeric",
      bit: 1 << 1,
      ccBits: [9, 11, 13]
    };
    exports2.BYTE = {
      id: "Byte",
      bit: 1 << 2,
      ccBits: [8, 16, 16]
    };
    exports2.KANJI = {
      id: "Kanji",
      bit: 1 << 3,
      ccBits: [8, 10, 12]
    };
    exports2.MIXED = {
      bit: -1
    };
    exports2.getCharCountIndicator = function getCharCountIndicator(mode, version) {
      if (!mode.ccBits) throw new Error("Invalid mode: " + mode);
      if (!VersionCheck.isValid(version)) {
        throw new Error("Invalid version: " + version);
      }
      if (version >= 1 && version < 10) return mode.ccBits[0];
      else if (version < 27) return mode.ccBits[1];
      return mode.ccBits[2];
    };
    exports2.getBestModeForData = function getBestModeForData(dataStr) {
      if (Regex.testNumeric(dataStr)) return exports2.NUMERIC;
      else if (Regex.testAlphanumeric(dataStr)) return exports2.ALPHANUMERIC;
      else if (Regex.testKanji(dataStr)) return exports2.KANJI;
      else return exports2.BYTE;
    };
    exports2.toString = function toString(mode) {
      if (mode && mode.id) return mode.id;
      throw new Error("Invalid mode");
    };
    exports2.isValid = function isValid(mode) {
      return mode && mode.bit && mode.ccBits;
    };
    function fromString(string) {
      if (typeof string !== "string") {
        throw new Error("Param is not a string");
      }
      const lcStr = string.toLowerCase();
      switch (lcStr) {
        case "numeric":
          return exports2.NUMERIC;
        case "alphanumeric":
          return exports2.ALPHANUMERIC;
        case "kanji":
          return exports2.KANJI;
        case "byte":
          return exports2.BYTE;
        default:
          throw new Error("Unknown mode: " + string);
      }
    }
    exports2.from = function from(value, defaultValue) {
      if (exports2.isValid(value)) {
        return value;
      }
      try {
        return fromString(value);
      } catch (e) {
        return defaultValue;
      }
    };
  }
});

// ../../node_modules/qrcode/lib/core/version.js
var require_version = __commonJS({
  "../../node_modules/qrcode/lib/core/version.js"(exports2) {
    var Utils = require_utils();
    var ECCode = require_error_correction_code();
    var ECLevel = require_error_correction_level();
    var Mode = require_mode();
    var VersionCheck = require_version_check();
    var G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
    var G18_BCH = Utils.getBCHDigit(G18);
    function getBestVersionForDataLength(mode, length, errorCorrectionLevel) {
      for (let currentVersion = 1; currentVersion <= 40; currentVersion++) {
        if (length <= exports2.getCapacity(currentVersion, errorCorrectionLevel, mode)) {
          return currentVersion;
        }
      }
      return void 0;
    }
    function getReservedBitsCount(mode, version) {
      return Mode.getCharCountIndicator(mode, version) + 4;
    }
    function getTotalBitsFromDataArray(segments, version) {
      let totalBits = 0;
      segments.forEach(function(data) {
        const reservedBits = getReservedBitsCount(data.mode, version);
        totalBits += reservedBits + data.getBitsLength();
      });
      return totalBits;
    }
    function getBestVersionForMixedData(segments, errorCorrectionLevel) {
      for (let currentVersion = 1; currentVersion <= 40; currentVersion++) {
        const length = getTotalBitsFromDataArray(segments, currentVersion);
        if (length <= exports2.getCapacity(currentVersion, errorCorrectionLevel, Mode.MIXED)) {
          return currentVersion;
        }
      }
      return void 0;
    }
    exports2.from = function from(value, defaultValue) {
      if (VersionCheck.isValid(value)) {
        return parseInt(value, 10);
      }
      return defaultValue;
    };
    exports2.getCapacity = function getCapacity(version, errorCorrectionLevel, mode) {
      if (!VersionCheck.isValid(version)) {
        throw new Error("Invalid QR Code version");
      }
      if (typeof mode === "undefined") mode = Mode.BYTE;
      const totalCodewords = Utils.getSymbolTotalCodewords(version);
      const ecTotalCodewords = ECCode.getTotalCodewordsCount(version, errorCorrectionLevel);
      const dataTotalCodewordsBits = (totalCodewords - ecTotalCodewords) * 8;
      if (mode === Mode.MIXED) return dataTotalCodewordsBits;
      const usableBits = dataTotalCodewordsBits - getReservedBitsCount(mode, version);
      switch (mode) {
        case Mode.NUMERIC:
          return Math.floor(usableBits / 10 * 3);
        case Mode.ALPHANUMERIC:
          return Math.floor(usableBits / 11 * 2);
        case Mode.KANJI:
          return Math.floor(usableBits / 13);
        case Mode.BYTE:
        default:
          return Math.floor(usableBits / 8);
      }
    };
    exports2.getBestVersionForData = function getBestVersionForData(data, errorCorrectionLevel) {
      let seg;
      const ecl = ECLevel.from(errorCorrectionLevel, ECLevel.M);
      if (Array.isArray(data)) {
        if (data.length > 1) {
          return getBestVersionForMixedData(data, ecl);
        }
        if (data.length === 0) {
          return 1;
        }
        seg = data[0];
      } else {
        seg = data;
      }
      return getBestVersionForDataLength(seg.mode, seg.getLength(), ecl);
    };
    exports2.getEncodedBits = function getEncodedBits(version) {
      if (!VersionCheck.isValid(version) || version < 7) {
        throw new Error("Invalid QR Code version");
      }
      let d = version << 12;
      while (Utils.getBCHDigit(d) - G18_BCH >= 0) {
        d ^= G18 << Utils.getBCHDigit(d) - G18_BCH;
      }
      return version << 12 | d;
    };
  }
});

// ../../node_modules/qrcode/lib/core/format-info.js
var require_format_info = __commonJS({
  "../../node_modules/qrcode/lib/core/format-info.js"(exports2) {
    var Utils = require_utils();
    var G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
    var G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
    var G15_BCH = Utils.getBCHDigit(G15);
    exports2.getEncodedBits = function getEncodedBits(errorCorrectionLevel, mask) {
      const data = errorCorrectionLevel.bit << 3 | mask;
      let d = data << 10;
      while (Utils.getBCHDigit(d) - G15_BCH >= 0) {
        d ^= G15 << Utils.getBCHDigit(d) - G15_BCH;
      }
      return (data << 10 | d) ^ G15_MASK;
    };
  }
});

// ../../node_modules/qrcode/lib/core/numeric-data.js
var require_numeric_data = __commonJS({
  "../../node_modules/qrcode/lib/core/numeric-data.js"(exports2, module2) {
    var Mode = require_mode();
    function NumericData(data) {
      this.mode = Mode.NUMERIC;
      this.data = data.toString();
    }
    NumericData.getBitsLength = function getBitsLength(length) {
      return 10 * Math.floor(length / 3) + (length % 3 ? length % 3 * 3 + 1 : 0);
    };
    NumericData.prototype.getLength = function getLength() {
      return this.data.length;
    };
    NumericData.prototype.getBitsLength = function getBitsLength() {
      return NumericData.getBitsLength(this.data.length);
    };
    NumericData.prototype.write = function write(bitBuffer) {
      let i, group, value;
      for (i = 0; i + 3 <= this.data.length; i += 3) {
        group = this.data.substr(i, 3);
        value = parseInt(group, 10);
        bitBuffer.put(value, 10);
      }
      const remainingNum = this.data.length - i;
      if (remainingNum > 0) {
        group = this.data.substr(i);
        value = parseInt(group, 10);
        bitBuffer.put(value, remainingNum * 3 + 1);
      }
    };
    module2.exports = NumericData;
  }
});

// ../../node_modules/qrcode/lib/core/alphanumeric-data.js
var require_alphanumeric_data = __commonJS({
  "../../node_modules/qrcode/lib/core/alphanumeric-data.js"(exports2, module2) {
    var Mode = require_mode();
    var ALPHA_NUM_CHARS = [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
      "H",
      "I",
      "J",
      "K",
      "L",
      "M",
      "N",
      "O",
      "P",
      "Q",
      "R",
      "S",
      "T",
      "U",
      "V",
      "W",
      "X",
      "Y",
      "Z",
      " ",
      "$",
      "%",
      "*",
      "+",
      "-",
      ".",
      "/",
      ":"
    ];
    function AlphanumericData(data) {
      this.mode = Mode.ALPHANUMERIC;
      this.data = data;
    }
    AlphanumericData.getBitsLength = function getBitsLength(length) {
      return 11 * Math.floor(length / 2) + 6 * (length % 2);
    };
    AlphanumericData.prototype.getLength = function getLength() {
      return this.data.length;
    };
    AlphanumericData.prototype.getBitsLength = function getBitsLength() {
      return AlphanumericData.getBitsLength(this.data.length);
    };
    AlphanumericData.prototype.write = function write(bitBuffer) {
      let i;
      for (i = 0; i + 2 <= this.data.length; i += 2) {
        let value = ALPHA_NUM_CHARS.indexOf(this.data[i]) * 45;
        value += ALPHA_NUM_CHARS.indexOf(this.data[i + 1]);
        bitBuffer.put(value, 11);
      }
      if (this.data.length % 2) {
        bitBuffer.put(ALPHA_NUM_CHARS.indexOf(this.data[i]), 6);
      }
    };
    module2.exports = AlphanumericData;
  }
});

// ../../node_modules/qrcode/lib/core/byte-data.js
var require_byte_data = __commonJS({
  "../../node_modules/qrcode/lib/core/byte-data.js"(exports2, module2) {
    var Mode = require_mode();
    function ByteData(data) {
      this.mode = Mode.BYTE;
      if (typeof data === "string") {
        this.data = new TextEncoder().encode(data);
      } else {
        this.data = new Uint8Array(data);
      }
    }
    ByteData.getBitsLength = function getBitsLength(length) {
      return length * 8;
    };
    ByteData.prototype.getLength = function getLength() {
      return this.data.length;
    };
    ByteData.prototype.getBitsLength = function getBitsLength() {
      return ByteData.getBitsLength(this.data.length);
    };
    ByteData.prototype.write = function(bitBuffer) {
      for (let i = 0, l = this.data.length; i < l; i++) {
        bitBuffer.put(this.data[i], 8);
      }
    };
    module2.exports = ByteData;
  }
});

// ../../node_modules/qrcode/lib/core/kanji-data.js
var require_kanji_data = __commonJS({
  "../../node_modules/qrcode/lib/core/kanji-data.js"(exports2, module2) {
    var Mode = require_mode();
    var Utils = require_utils();
    function KanjiData(data) {
      this.mode = Mode.KANJI;
      this.data = data;
    }
    KanjiData.getBitsLength = function getBitsLength(length) {
      return length * 13;
    };
    KanjiData.prototype.getLength = function getLength() {
      return this.data.length;
    };
    KanjiData.prototype.getBitsLength = function getBitsLength() {
      return KanjiData.getBitsLength(this.data.length);
    };
    KanjiData.prototype.write = function(bitBuffer) {
      let i;
      for (i = 0; i < this.data.length; i++) {
        let value = Utils.toSJIS(this.data[i]);
        if (value >= 33088 && value <= 40956) {
          value -= 33088;
        } else if (value >= 57408 && value <= 60351) {
          value -= 49472;
        } else {
          throw new Error(
            "Invalid SJIS character: " + this.data[i] + "\nMake sure your charset is UTF-8"
          );
        }
        value = (value >>> 8 & 255) * 192 + (value & 255);
        bitBuffer.put(value, 13);
      }
    };
    module2.exports = KanjiData;
  }
});

// ../../node_modules/dijkstrajs/dijkstra.js
var require_dijkstra = __commonJS({
  "../../node_modules/dijkstrajs/dijkstra.js"(exports2, module2) {
    "use strict";
    var dijkstra = {
      single_source_shortest_paths: function(graph, s, d) {
        var predecessors = {};
        var costs = {};
        costs[s] = 0;
        var open = dijkstra.PriorityQueue.make();
        open.push(s, 0);
        var closest, u, v, cost_of_s_to_u, adjacent_nodes, cost_of_e, cost_of_s_to_u_plus_cost_of_e, cost_of_s_to_v, first_visit;
        while (!open.empty()) {
          closest = open.pop();
          u = closest.value;
          cost_of_s_to_u = closest.cost;
          adjacent_nodes = graph[u] || {};
          for (v in adjacent_nodes) {
            if (adjacent_nodes.hasOwnProperty(v)) {
              cost_of_e = adjacent_nodes[v];
              cost_of_s_to_u_plus_cost_of_e = cost_of_s_to_u + cost_of_e;
              cost_of_s_to_v = costs[v];
              first_visit = typeof costs[v] === "undefined";
              if (first_visit || cost_of_s_to_v > cost_of_s_to_u_plus_cost_of_e) {
                costs[v] = cost_of_s_to_u_plus_cost_of_e;
                open.push(v, cost_of_s_to_u_plus_cost_of_e);
                predecessors[v] = u;
              }
            }
          }
        }
        if (typeof d !== "undefined" && typeof costs[d] === "undefined") {
          var msg = ["Could not find a path from ", s, " to ", d, "."].join("");
          throw new Error(msg);
        }
        return predecessors;
      },
      extract_shortest_path_from_predecessor_list: function(predecessors, d) {
        var nodes = [];
        var u = d;
        var predecessor;
        while (u) {
          nodes.push(u);
          predecessor = predecessors[u];
          u = predecessors[u];
        }
        nodes.reverse();
        return nodes;
      },
      find_path: function(graph, s, d) {
        var predecessors = dijkstra.single_source_shortest_paths(graph, s, d);
        return dijkstra.extract_shortest_path_from_predecessor_list(
          predecessors,
          d
        );
      },
      /**
       * A very naive priority queue implementation.
       */
      PriorityQueue: {
        make: function(opts) {
          var T = dijkstra.PriorityQueue, t = {}, key;
          opts = opts || {};
          for (key in T) {
            if (T.hasOwnProperty(key)) {
              t[key] = T[key];
            }
          }
          t.queue = [];
          t.sorter = opts.sorter || T.default_sorter;
          return t;
        },
        default_sorter: function(a, b) {
          return a.cost - b.cost;
        },
        /**
         * Add a new item to the queue and ensure the highest priority element
         * is at the front of the queue.
         */
        push: function(value, cost) {
          var item = { value, cost };
          this.queue.push(item);
          this.queue.sort(this.sorter);
        },
        /**
         * Return the highest priority element in the queue.
         */
        pop: function() {
          return this.queue.shift();
        },
        empty: function() {
          return this.queue.length === 0;
        }
      }
    };
    if (typeof module2 !== "undefined") {
      module2.exports = dijkstra;
    }
  }
});

// ../../node_modules/qrcode/lib/core/segments.js
var require_segments = __commonJS({
  "../../node_modules/qrcode/lib/core/segments.js"(exports2) {
    var Mode = require_mode();
    var NumericData = require_numeric_data();
    var AlphanumericData = require_alphanumeric_data();
    var ByteData = require_byte_data();
    var KanjiData = require_kanji_data();
    var Regex = require_regex();
    var Utils = require_utils();
    var dijkstra = require_dijkstra();
    function getStringByteLength(str) {
      return unescape(encodeURIComponent(str)).length;
    }
    function getSegments(regex, mode, str) {
      const segments = [];
      let result;
      while ((result = regex.exec(str)) !== null) {
        segments.push({
          data: result[0],
          index: result.index,
          mode,
          length: result[0].length
        });
      }
      return segments;
    }
    function getSegmentsFromString(dataStr) {
      const numSegs = getSegments(Regex.NUMERIC, Mode.NUMERIC, dataStr);
      const alphaNumSegs = getSegments(Regex.ALPHANUMERIC, Mode.ALPHANUMERIC, dataStr);
      let byteSegs;
      let kanjiSegs;
      if (Utils.isKanjiModeEnabled()) {
        byteSegs = getSegments(Regex.BYTE, Mode.BYTE, dataStr);
        kanjiSegs = getSegments(Regex.KANJI, Mode.KANJI, dataStr);
      } else {
        byteSegs = getSegments(Regex.BYTE_KANJI, Mode.BYTE, dataStr);
        kanjiSegs = [];
      }
      const segs = numSegs.concat(alphaNumSegs, byteSegs, kanjiSegs);
      return segs.sort(function(s1, s2) {
        return s1.index - s2.index;
      }).map(function(obj) {
        return {
          data: obj.data,
          mode: obj.mode,
          length: obj.length
        };
      });
    }
    function getSegmentBitsLength(length, mode) {
      switch (mode) {
        case Mode.NUMERIC:
          return NumericData.getBitsLength(length);
        case Mode.ALPHANUMERIC:
          return AlphanumericData.getBitsLength(length);
        case Mode.KANJI:
          return KanjiData.getBitsLength(length);
        case Mode.BYTE:
          return ByteData.getBitsLength(length);
      }
    }
    function mergeSegments(segs) {
      return segs.reduce(function(acc, curr) {
        const prevSeg = acc.length - 1 >= 0 ? acc[acc.length - 1] : null;
        if (prevSeg && prevSeg.mode === curr.mode) {
          acc[acc.length - 1].data += curr.data;
          return acc;
        }
        acc.push(curr);
        return acc;
      }, []);
    }
    function buildNodes(segs) {
      const nodes = [];
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        switch (seg.mode) {
          case Mode.NUMERIC:
            nodes.push([
              seg,
              { data: seg.data, mode: Mode.ALPHANUMERIC, length: seg.length },
              { data: seg.data, mode: Mode.BYTE, length: seg.length }
            ]);
            break;
          case Mode.ALPHANUMERIC:
            nodes.push([
              seg,
              { data: seg.data, mode: Mode.BYTE, length: seg.length }
            ]);
            break;
          case Mode.KANJI:
            nodes.push([
              seg,
              { data: seg.data, mode: Mode.BYTE, length: getStringByteLength(seg.data) }
            ]);
            break;
          case Mode.BYTE:
            nodes.push([
              { data: seg.data, mode: Mode.BYTE, length: getStringByteLength(seg.data) }
            ]);
        }
      }
      return nodes;
    }
    function buildGraph(nodes, version) {
      const table = {};
      const graph = { start: {} };
      let prevNodeIds = ["start"];
      for (let i = 0; i < nodes.length; i++) {
        const nodeGroup = nodes[i];
        const currentNodeIds = [];
        for (let j = 0; j < nodeGroup.length; j++) {
          const node = nodeGroup[j];
          const key = "" + i + j;
          currentNodeIds.push(key);
          table[key] = { node, lastCount: 0 };
          graph[key] = {};
          for (let n = 0; n < prevNodeIds.length; n++) {
            const prevNodeId = prevNodeIds[n];
            if (table[prevNodeId] && table[prevNodeId].node.mode === node.mode) {
              graph[prevNodeId][key] = getSegmentBitsLength(table[prevNodeId].lastCount + node.length, node.mode) - getSegmentBitsLength(table[prevNodeId].lastCount, node.mode);
              table[prevNodeId].lastCount += node.length;
            } else {
              if (table[prevNodeId]) table[prevNodeId].lastCount = node.length;
              graph[prevNodeId][key] = getSegmentBitsLength(node.length, node.mode) + 4 + Mode.getCharCountIndicator(node.mode, version);
            }
          }
        }
        prevNodeIds = currentNodeIds;
      }
      for (let n = 0; n < prevNodeIds.length; n++) {
        graph[prevNodeIds[n]].end = 0;
      }
      return { map: graph, table };
    }
    function buildSingleSegment(data, modesHint) {
      let mode;
      const bestMode = Mode.getBestModeForData(data);
      mode = Mode.from(modesHint, bestMode);
      if (mode !== Mode.BYTE && mode.bit < bestMode.bit) {
        throw new Error('"' + data + '" cannot be encoded with mode ' + Mode.toString(mode) + ".\n Suggested mode is: " + Mode.toString(bestMode));
      }
      if (mode === Mode.KANJI && !Utils.isKanjiModeEnabled()) {
        mode = Mode.BYTE;
      }
      switch (mode) {
        case Mode.NUMERIC:
          return new NumericData(data);
        case Mode.ALPHANUMERIC:
          return new AlphanumericData(data);
        case Mode.KANJI:
          return new KanjiData(data);
        case Mode.BYTE:
          return new ByteData(data);
      }
    }
    exports2.fromArray = function fromArray(array) {
      return array.reduce(function(acc, seg) {
        if (typeof seg === "string") {
          acc.push(buildSingleSegment(seg, null));
        } else if (seg.data) {
          acc.push(buildSingleSegment(seg.data, seg.mode));
        }
        return acc;
      }, []);
    };
    exports2.fromString = function fromString(data, version) {
      const segs = getSegmentsFromString(data, Utils.isKanjiModeEnabled());
      const nodes = buildNodes(segs);
      const graph = buildGraph(nodes, version);
      const path = dijkstra.find_path(graph.map, "start", "end");
      const optimizedSegs = [];
      for (let i = 1; i < path.length - 1; i++) {
        optimizedSegs.push(graph.table[path[i]].node);
      }
      return exports2.fromArray(mergeSegments(optimizedSegs));
    };
    exports2.rawSplit = function rawSplit(data) {
      return exports2.fromArray(
        getSegmentsFromString(data, Utils.isKanjiModeEnabled())
      );
    };
  }
});

// ../../node_modules/qrcode/lib/core/qrcode.js
var require_qrcode = __commonJS({
  "../../node_modules/qrcode/lib/core/qrcode.js"(exports2) {
    var Utils = require_utils();
    var ECLevel = require_error_correction_level();
    var BitBuffer = require_bit_buffer();
    var BitMatrix = require_bit_matrix();
    var AlignmentPattern = require_alignment_pattern();
    var FinderPattern = require_finder_pattern();
    var MaskPattern = require_mask_pattern();
    var ECCode = require_error_correction_code();
    var ReedSolomonEncoder = require_reed_solomon_encoder();
    var Version = require_version();
    var FormatInfo = require_format_info();
    var Mode = require_mode();
    var Segments = require_segments();
    function setupFinderPattern(matrix, version) {
      const size = matrix.size;
      const pos = FinderPattern.getPositions(version);
      for (let i = 0; i < pos.length; i++) {
        const row = pos[i][0];
        const col = pos[i][1];
        for (let r = -1; r <= 7; r++) {
          if (row + r <= -1 || size <= row + r) continue;
          for (let c = -1; c <= 7; c++) {
            if (col + c <= -1 || size <= col + c) continue;
            if (r >= 0 && r <= 6 && (c === 0 || c === 6) || c >= 0 && c <= 6 && (r === 0 || r === 6) || r >= 2 && r <= 4 && c >= 2 && c <= 4) {
              matrix.set(row + r, col + c, true, true);
            } else {
              matrix.set(row + r, col + c, false, true);
            }
          }
        }
      }
    }
    function setupTimingPattern(matrix) {
      const size = matrix.size;
      for (let r = 8; r < size - 8; r++) {
        const value = r % 2 === 0;
        matrix.set(r, 6, value, true);
        matrix.set(6, r, value, true);
      }
    }
    function setupAlignmentPattern(matrix, version) {
      const pos = AlignmentPattern.getPositions(version);
      for (let i = 0; i < pos.length; i++) {
        const row = pos[i][0];
        const col = pos[i][1];
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            if (r === -2 || r === 2 || c === -2 || c === 2 || r === 0 && c === 0) {
              matrix.set(row + r, col + c, true, true);
            } else {
              matrix.set(row + r, col + c, false, true);
            }
          }
        }
      }
    }
    function setupVersionInfo(matrix, version) {
      const size = matrix.size;
      const bits = Version.getEncodedBits(version);
      let row, col, mod;
      for (let i = 0; i < 18; i++) {
        row = Math.floor(i / 3);
        col = i % 3 + size - 8 - 3;
        mod = (bits >> i & 1) === 1;
        matrix.set(row, col, mod, true);
        matrix.set(col, row, mod, true);
      }
    }
    function setupFormatInfo(matrix, errorCorrectionLevel, maskPattern) {
      const size = matrix.size;
      const bits = FormatInfo.getEncodedBits(errorCorrectionLevel, maskPattern);
      let i, mod;
      for (i = 0; i < 15; i++) {
        mod = (bits >> i & 1) === 1;
        if (i < 6) {
          matrix.set(i, 8, mod, true);
        } else if (i < 8) {
          matrix.set(i + 1, 8, mod, true);
        } else {
          matrix.set(size - 15 + i, 8, mod, true);
        }
        if (i < 8) {
          matrix.set(8, size - i - 1, mod, true);
        } else if (i < 9) {
          matrix.set(8, 15 - i - 1 + 1, mod, true);
        } else {
          matrix.set(8, 15 - i - 1, mod, true);
        }
      }
      matrix.set(size - 8, 8, 1, true);
    }
    function setupData(matrix, data) {
      const size = matrix.size;
      let inc = -1;
      let row = size - 1;
      let bitIndex = 7;
      let byteIndex = 0;
      for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        while (true) {
          for (let c = 0; c < 2; c++) {
            if (!matrix.isReserved(row, col - c)) {
              let dark = false;
              if (byteIndex < data.length) {
                dark = (data[byteIndex] >>> bitIndex & 1) === 1;
              }
              matrix.set(row, col - c, dark);
              bitIndex--;
              if (bitIndex === -1) {
                byteIndex++;
                bitIndex = 7;
              }
            }
          }
          row += inc;
          if (row < 0 || size <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    }
    function createData(version, errorCorrectionLevel, segments) {
      const buffer = new BitBuffer();
      segments.forEach(function(data) {
        buffer.put(data.mode.bit, 4);
        buffer.put(data.getLength(), Mode.getCharCountIndicator(data.mode, version));
        data.write(buffer);
      });
      const totalCodewords = Utils.getSymbolTotalCodewords(version);
      const ecTotalCodewords = ECCode.getTotalCodewordsCount(version, errorCorrectionLevel);
      const dataTotalCodewordsBits = (totalCodewords - ecTotalCodewords) * 8;
      if (buffer.getLengthInBits() + 4 <= dataTotalCodewordsBits) {
        buffer.put(0, 4);
      }
      while (buffer.getLengthInBits() % 8 !== 0) {
        buffer.putBit(0);
      }
      const remainingByte = (dataTotalCodewordsBits - buffer.getLengthInBits()) / 8;
      for (let i = 0; i < remainingByte; i++) {
        buffer.put(i % 2 ? 17 : 236, 8);
      }
      return createCodewords(buffer, version, errorCorrectionLevel);
    }
    function createCodewords(bitBuffer, version, errorCorrectionLevel) {
      const totalCodewords = Utils.getSymbolTotalCodewords(version);
      const ecTotalCodewords = ECCode.getTotalCodewordsCount(version, errorCorrectionLevel);
      const dataTotalCodewords = totalCodewords - ecTotalCodewords;
      const ecTotalBlocks = ECCode.getBlocksCount(version, errorCorrectionLevel);
      const blocksInGroup2 = totalCodewords % ecTotalBlocks;
      const blocksInGroup1 = ecTotalBlocks - blocksInGroup2;
      const totalCodewordsInGroup1 = Math.floor(totalCodewords / ecTotalBlocks);
      const dataCodewordsInGroup1 = Math.floor(dataTotalCodewords / ecTotalBlocks);
      const dataCodewordsInGroup2 = dataCodewordsInGroup1 + 1;
      const ecCount = totalCodewordsInGroup1 - dataCodewordsInGroup1;
      const rs = new ReedSolomonEncoder(ecCount);
      let offset = 0;
      const dcData = new Array(ecTotalBlocks);
      const ecData = new Array(ecTotalBlocks);
      let maxDataSize = 0;
      const buffer = new Uint8Array(bitBuffer.buffer);
      for (let b = 0; b < ecTotalBlocks; b++) {
        const dataSize = b < blocksInGroup1 ? dataCodewordsInGroup1 : dataCodewordsInGroup2;
        dcData[b] = buffer.slice(offset, offset + dataSize);
        ecData[b] = rs.encode(dcData[b]);
        offset += dataSize;
        maxDataSize = Math.max(maxDataSize, dataSize);
      }
      const data = new Uint8Array(totalCodewords);
      let index = 0;
      let i, r;
      for (i = 0; i < maxDataSize; i++) {
        for (r = 0; r < ecTotalBlocks; r++) {
          if (i < dcData[r].length) {
            data[index++] = dcData[r][i];
          }
        }
      }
      for (i = 0; i < ecCount; i++) {
        for (r = 0; r < ecTotalBlocks; r++) {
          data[index++] = ecData[r][i];
        }
      }
      return data;
    }
    function createSymbol(data, version, errorCorrectionLevel, maskPattern) {
      let segments;
      if (Array.isArray(data)) {
        segments = Segments.fromArray(data);
      } else if (typeof data === "string") {
        let estimatedVersion = version;
        if (!estimatedVersion) {
          const rawSegments = Segments.rawSplit(data);
          estimatedVersion = Version.getBestVersionForData(rawSegments, errorCorrectionLevel);
        }
        segments = Segments.fromString(data, estimatedVersion || 40);
      } else {
        throw new Error("Invalid data");
      }
      const bestVersion = Version.getBestVersionForData(segments, errorCorrectionLevel);
      if (!bestVersion) {
        throw new Error("The amount of data is too big to be stored in a QR Code");
      }
      if (!version) {
        version = bestVersion;
      } else if (version < bestVersion) {
        throw new Error(
          "\nThe chosen QR Code version cannot contain this amount of data.\nMinimum version required to store current data is: " + bestVersion + ".\n"
        );
      }
      const dataBits = createData(version, errorCorrectionLevel, segments);
      const moduleCount = Utils.getSymbolSize(version);
      const modules = new BitMatrix(moduleCount);
      setupFinderPattern(modules, version);
      setupTimingPattern(modules);
      setupAlignmentPattern(modules, version);
      setupFormatInfo(modules, errorCorrectionLevel, 0);
      if (version >= 7) {
        setupVersionInfo(modules, version);
      }
      setupData(modules, dataBits);
      if (isNaN(maskPattern)) {
        maskPattern = MaskPattern.getBestMask(
          modules,
          setupFormatInfo.bind(null, modules, errorCorrectionLevel)
        );
      }
      MaskPattern.applyMask(maskPattern, modules);
      setupFormatInfo(modules, errorCorrectionLevel, maskPattern);
      return {
        modules,
        version,
        errorCorrectionLevel,
        maskPattern,
        segments
      };
    }
    exports2.create = function create(data, options) {
      if (typeof data === "undefined" || data === "") {
        throw new Error("No input text");
      }
      let errorCorrectionLevel = ECLevel.M;
      let version;
      let mask;
      if (typeof options !== "undefined") {
        errorCorrectionLevel = ECLevel.from(options.errorCorrectionLevel, ECLevel.M);
        version = Version.from(options.version);
        mask = MaskPattern.from(options.maskPattern);
        if (options.toSJISFunc) {
          Utils.setToSJISFunction(options.toSJISFunc);
        }
      }
      return createSymbol(data, version, errorCorrectionLevel, mask);
    };
  }
});

// ../../node_modules/pngjs/lib/chunkstream.js
var require_chunkstream = __commonJS({
  "../../node_modules/pngjs/lib/chunkstream.js"(exports2, module2) {
    "use strict";
    var util = require("util");
    var Stream = require("stream");
    var ChunkStream = module2.exports = function() {
      Stream.call(this);
      this._buffers = [];
      this._buffered = 0;
      this._reads = [];
      this._paused = false;
      this._encoding = "utf8";
      this.writable = true;
    };
    util.inherits(ChunkStream, Stream);
    ChunkStream.prototype.read = function(length, callback) {
      this._reads.push({
        length: Math.abs(length),
        // if length < 0 then at most this length
        allowLess: length < 0,
        func: callback
      });
      process.nextTick(
        function() {
          this._process();
          if (this._paused && this._reads && this._reads.length > 0) {
            this._paused = false;
            this.emit("drain");
          }
        }.bind(this)
      );
    };
    ChunkStream.prototype.write = function(data, encoding) {
      if (!this.writable) {
        this.emit("error", new Error("Stream not writable"));
        return false;
      }
      let dataBuffer;
      if (Buffer.isBuffer(data)) {
        dataBuffer = data;
      } else {
        dataBuffer = Buffer.from(data, encoding || this._encoding);
      }
      this._buffers.push(dataBuffer);
      this._buffered += dataBuffer.length;
      this._process();
      if (this._reads && this._reads.length === 0) {
        this._paused = true;
      }
      return this.writable && !this._paused;
    };
    ChunkStream.prototype.end = function(data, encoding) {
      if (data) {
        this.write(data, encoding);
      }
      this.writable = false;
      if (!this._buffers) {
        return;
      }
      if (this._buffers.length === 0) {
        this._end();
      } else {
        this._buffers.push(null);
        this._process();
      }
    };
    ChunkStream.prototype.destroySoon = ChunkStream.prototype.end;
    ChunkStream.prototype._end = function() {
      if (this._reads.length > 0) {
        this.emit("error", new Error("Unexpected end of input"));
      }
      this.destroy();
    };
    ChunkStream.prototype.destroy = function() {
      if (!this._buffers) {
        return;
      }
      this.writable = false;
      this._reads = null;
      this._buffers = null;
      this.emit("close");
    };
    ChunkStream.prototype._processReadAllowingLess = function(read) {
      this._reads.shift();
      let smallerBuf = this._buffers[0];
      if (smallerBuf.length > read.length) {
        this._buffered -= read.length;
        this._buffers[0] = smallerBuf.slice(read.length);
        read.func.call(this, smallerBuf.slice(0, read.length));
      } else {
        this._buffered -= smallerBuf.length;
        this._buffers.shift();
        read.func.call(this, smallerBuf);
      }
    };
    ChunkStream.prototype._processRead = function(read) {
      this._reads.shift();
      let pos = 0;
      let count = 0;
      let data = Buffer.alloc(read.length);
      while (pos < read.length) {
        let buf = this._buffers[count++];
        let len = Math.min(buf.length, read.length - pos);
        buf.copy(data, pos, 0, len);
        pos += len;
        if (len !== buf.length) {
          this._buffers[--count] = buf.slice(len);
        }
      }
      if (count > 0) {
        this._buffers.splice(0, count);
      }
      this._buffered -= read.length;
      read.func.call(this, data);
    };
    ChunkStream.prototype._process = function() {
      try {
        while (this._buffered > 0 && this._reads && this._reads.length > 0) {
          let read = this._reads[0];
          if (read.allowLess) {
            this._processReadAllowingLess(read);
          } else if (this._buffered >= read.length) {
            this._processRead(read);
          } else {
            break;
          }
        }
        if (this._buffers && !this.writable) {
          this._end();
        }
      } catch (ex) {
        this.emit("error", ex);
      }
    };
  }
});

// ../../node_modules/pngjs/lib/interlace.js
var require_interlace = __commonJS({
  "../../node_modules/pngjs/lib/interlace.js"(exports2) {
    "use strict";
    var imagePasses = [
      {
        // pass 1 - 1px
        x: [0],
        y: [0]
      },
      {
        // pass 2 - 1px
        x: [4],
        y: [0]
      },
      {
        // pass 3 - 2px
        x: [0, 4],
        y: [4]
      },
      {
        // pass 4 - 4px
        x: [2, 6],
        y: [0, 4]
      },
      {
        // pass 5 - 8px
        x: [0, 2, 4, 6],
        y: [2, 6]
      },
      {
        // pass 6 - 16px
        x: [1, 3, 5, 7],
        y: [0, 2, 4, 6]
      },
      {
        // pass 7 - 32px
        x: [0, 1, 2, 3, 4, 5, 6, 7],
        y: [1, 3, 5, 7]
      }
    ];
    exports2.getImagePasses = function(width, height) {
      let images = [];
      let xLeftOver = width % 8;
      let yLeftOver = height % 8;
      let xRepeats = (width - xLeftOver) / 8;
      let yRepeats = (height - yLeftOver) / 8;
      for (let i = 0; i < imagePasses.length; i++) {
        let pass = imagePasses[i];
        let passWidth = xRepeats * pass.x.length;
        let passHeight = yRepeats * pass.y.length;
        for (let j = 0; j < pass.x.length; j++) {
          if (pass.x[j] < xLeftOver) {
            passWidth++;
          } else {
            break;
          }
        }
        for (let j = 0; j < pass.y.length; j++) {
          if (pass.y[j] < yLeftOver) {
            passHeight++;
          } else {
            break;
          }
        }
        if (passWidth > 0 && passHeight > 0) {
          images.push({ width: passWidth, height: passHeight, index: i });
        }
      }
      return images;
    };
    exports2.getInterlaceIterator = function(width) {
      return function(x, y, pass) {
        let outerXLeftOver = x % imagePasses[pass].x.length;
        let outerX = (x - outerXLeftOver) / imagePasses[pass].x.length * 8 + imagePasses[pass].x[outerXLeftOver];
        let outerYLeftOver = y % imagePasses[pass].y.length;
        let outerY = (y - outerYLeftOver) / imagePasses[pass].y.length * 8 + imagePasses[pass].y[outerYLeftOver];
        return outerX * 4 + outerY * width * 4;
      };
    };
  }
});

// ../../node_modules/pngjs/lib/paeth-predictor.js
var require_paeth_predictor = __commonJS({
  "../../node_modules/pngjs/lib/paeth-predictor.js"(exports2, module2) {
    "use strict";
    module2.exports = function paethPredictor(left, above, upLeft) {
      let paeth = left + above - upLeft;
      let pLeft = Math.abs(paeth - left);
      let pAbove = Math.abs(paeth - above);
      let pUpLeft = Math.abs(paeth - upLeft);
      if (pLeft <= pAbove && pLeft <= pUpLeft) {
        return left;
      }
      if (pAbove <= pUpLeft) {
        return above;
      }
      return upLeft;
    };
  }
});

// ../../node_modules/pngjs/lib/filter-parse.js
var require_filter_parse = __commonJS({
  "../../node_modules/pngjs/lib/filter-parse.js"(exports2, module2) {
    "use strict";
    var interlaceUtils = require_interlace();
    var paethPredictor = require_paeth_predictor();
    function getByteWidth(width, bpp, depth) {
      let byteWidth = width * bpp;
      if (depth !== 8) {
        byteWidth = Math.ceil(byteWidth / (8 / depth));
      }
      return byteWidth;
    }
    var Filter = module2.exports = function(bitmapInfo, dependencies) {
      let width = bitmapInfo.width;
      let height = bitmapInfo.height;
      let interlace = bitmapInfo.interlace;
      let bpp = bitmapInfo.bpp;
      let depth = bitmapInfo.depth;
      this.read = dependencies.read;
      this.write = dependencies.write;
      this.complete = dependencies.complete;
      this._imageIndex = 0;
      this._images = [];
      if (interlace) {
        let passes = interlaceUtils.getImagePasses(width, height);
        for (let i = 0; i < passes.length; i++) {
          this._images.push({
            byteWidth: getByteWidth(passes[i].width, bpp, depth),
            height: passes[i].height,
            lineIndex: 0
          });
        }
      } else {
        this._images.push({
          byteWidth: getByteWidth(width, bpp, depth),
          height,
          lineIndex: 0
        });
      }
      if (depth === 8) {
        this._xComparison = bpp;
      } else if (depth === 16) {
        this._xComparison = bpp * 2;
      } else {
        this._xComparison = 1;
      }
    };
    Filter.prototype.start = function() {
      this.read(
        this._images[this._imageIndex].byteWidth + 1,
        this._reverseFilterLine.bind(this)
      );
    };
    Filter.prototype._unFilterType1 = function(rawData, unfilteredLine, byteWidth) {
      let xComparison = this._xComparison;
      let xBiggerThan = xComparison - 1;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f1Left = x > xBiggerThan ? unfilteredLine[x - xComparison] : 0;
        unfilteredLine[x] = rawByte + f1Left;
      }
    };
    Filter.prototype._unFilterType2 = function(rawData, unfilteredLine, byteWidth) {
      let lastLine = this._lastLine;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f2Up = lastLine ? lastLine[x] : 0;
        unfilteredLine[x] = rawByte + f2Up;
      }
    };
    Filter.prototype._unFilterType3 = function(rawData, unfilteredLine, byteWidth) {
      let xComparison = this._xComparison;
      let xBiggerThan = xComparison - 1;
      let lastLine = this._lastLine;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f3Up = lastLine ? lastLine[x] : 0;
        let f3Left = x > xBiggerThan ? unfilteredLine[x - xComparison] : 0;
        let f3Add = Math.floor((f3Left + f3Up) / 2);
        unfilteredLine[x] = rawByte + f3Add;
      }
    };
    Filter.prototype._unFilterType4 = function(rawData, unfilteredLine, byteWidth) {
      let xComparison = this._xComparison;
      let xBiggerThan = xComparison - 1;
      let lastLine = this._lastLine;
      for (let x = 0; x < byteWidth; x++) {
        let rawByte = rawData[1 + x];
        let f4Up = lastLine ? lastLine[x] : 0;
        let f4Left = x > xBiggerThan ? unfilteredLine[x - xComparison] : 0;
        let f4UpLeft = x > xBiggerThan && lastLine ? lastLine[x - xComparison] : 0;
        let f4Add = paethPredictor(f4Left, f4Up, f4UpLeft);
        unfilteredLine[x] = rawByte + f4Add;
      }
    };
    Filter.prototype._reverseFilterLine = function(rawData) {
      let filter = rawData[0];
      let unfilteredLine;
      let currentImage = this._images[this._imageIndex];
      let byteWidth = currentImage.byteWidth;
      if (filter === 0) {
        unfilteredLine = rawData.slice(1, byteWidth + 1);
      } else {
        unfilteredLine = Buffer.alloc(byteWidth);
        switch (filter) {
          case 1:
            this._unFilterType1(rawData, unfilteredLine, byteWidth);
            break;
          case 2:
            this._unFilterType2(rawData, unfilteredLine, byteWidth);
            break;
          case 3:
            this._unFilterType3(rawData, unfilteredLine, byteWidth);
            break;
          case 4:
            this._unFilterType4(rawData, unfilteredLine, byteWidth);
            break;
          default:
            throw new Error("Unrecognised filter type - " + filter);
        }
      }
      this.write(unfilteredLine);
      currentImage.lineIndex++;
      if (currentImage.lineIndex >= currentImage.height) {
        this._lastLine = null;
        this._imageIndex++;
        currentImage = this._images[this._imageIndex];
      } else {
        this._lastLine = unfilteredLine;
      }
      if (currentImage) {
        this.read(currentImage.byteWidth + 1, this._reverseFilterLine.bind(this));
      } else {
        this._lastLine = null;
        this.complete();
      }
    };
  }
});

// ../../node_modules/pngjs/lib/filter-parse-async.js
var require_filter_parse_async = __commonJS({
  "../../node_modules/pngjs/lib/filter-parse-async.js"(exports2, module2) {
    "use strict";
    var util = require("util");
    var ChunkStream = require_chunkstream();
    var Filter = require_filter_parse();
    var FilterAsync = module2.exports = function(bitmapInfo) {
      ChunkStream.call(this);
      let buffers = [];
      let that = this;
      this._filter = new Filter(bitmapInfo, {
        read: this.read.bind(this),
        write: function(buffer) {
          buffers.push(buffer);
        },
        complete: function() {
          that.emit("complete", Buffer.concat(buffers));
        }
      });
      this._filter.start();
    };
    util.inherits(FilterAsync, ChunkStream);
  }
});

// ../../node_modules/pngjs/lib/constants.js
var require_constants = __commonJS({
  "../../node_modules/pngjs/lib/constants.js"(exports2, module2) {
    "use strict";
    module2.exports = {
      PNG_SIGNATURE: [137, 80, 78, 71, 13, 10, 26, 10],
      TYPE_IHDR: 1229472850,
      TYPE_IEND: 1229278788,
      TYPE_IDAT: 1229209940,
      TYPE_PLTE: 1347179589,
      TYPE_tRNS: 1951551059,
      // eslint-disable-line camelcase
      TYPE_gAMA: 1732332865,
      // eslint-disable-line camelcase
      // color-type bits
      COLORTYPE_GRAYSCALE: 0,
      COLORTYPE_PALETTE: 1,
      COLORTYPE_COLOR: 2,
      COLORTYPE_ALPHA: 4,
      // e.g. grayscale and alpha
      // color-type combinations
      COLORTYPE_PALETTE_COLOR: 3,
      COLORTYPE_COLOR_ALPHA: 6,
      COLORTYPE_TO_BPP_MAP: {
        0: 1,
        2: 3,
        3: 1,
        4: 2,
        6: 4
      },
      GAMMA_DIVISION: 1e5
    };
  }
});

// ../../node_modules/pngjs/lib/crc.js
var require_crc = __commonJS({
  "../../node_modules/pngjs/lib/crc.js"(exports2, module2) {
    "use strict";
    var crcTable = [];
    (function() {
      for (let i = 0; i < 256; i++) {
        let currentCrc = i;
        for (let j = 0; j < 8; j++) {
          if (currentCrc & 1) {
            currentCrc = 3988292384 ^ currentCrc >>> 1;
          } else {
            currentCrc = currentCrc >>> 1;
          }
        }
        crcTable[i] = currentCrc;
      }
    })();
    var CrcCalculator = module2.exports = function() {
      this._crc = -1;
    };
    CrcCalculator.prototype.write = function(data) {
      for (let i = 0; i < data.length; i++) {
        this._crc = crcTable[(this._crc ^ data[i]) & 255] ^ this._crc >>> 8;
      }
      return true;
    };
    CrcCalculator.prototype.crc32 = function() {
      return this._crc ^ -1;
    };
    CrcCalculator.crc32 = function(buf) {
      let crc = -1;
      for (let i = 0; i < buf.length; i++) {
        crc = crcTable[(crc ^ buf[i]) & 255] ^ crc >>> 8;
      }
      return crc ^ -1;
    };
  }
});

// ../../node_modules/pngjs/lib/parser.js
var require_parser = __commonJS({
  "../../node_modules/pngjs/lib/parser.js"(exports2, module2) {
    "use strict";
    var constants = require_constants();
    var CrcCalculator = require_crc();
    var Parser = module2.exports = function(options, dependencies) {
      this._options = options;
      options.checkCRC = options.checkCRC !== false;
      this._hasIHDR = false;
      this._hasIEND = false;
      this._emittedHeadersFinished = false;
      this._palette = [];
      this._colorType = 0;
      this._chunks = {};
      this._chunks[constants.TYPE_IHDR] = this._handleIHDR.bind(this);
      this._chunks[constants.TYPE_IEND] = this._handleIEND.bind(this);
      this._chunks[constants.TYPE_IDAT] = this._handleIDAT.bind(this);
      this._chunks[constants.TYPE_PLTE] = this._handlePLTE.bind(this);
      this._chunks[constants.TYPE_tRNS] = this._handleTRNS.bind(this);
      this._chunks[constants.TYPE_gAMA] = this._handleGAMA.bind(this);
      this.read = dependencies.read;
      this.error = dependencies.error;
      this.metadata = dependencies.metadata;
      this.gamma = dependencies.gamma;
      this.transColor = dependencies.transColor;
      this.palette = dependencies.palette;
      this.parsed = dependencies.parsed;
      this.inflateData = dependencies.inflateData;
      this.finished = dependencies.finished;
      this.simpleTransparency = dependencies.simpleTransparency;
      this.headersFinished = dependencies.headersFinished || function() {
      };
    };
    Parser.prototype.start = function() {
      this.read(constants.PNG_SIGNATURE.length, this._parseSignature.bind(this));
    };
    Parser.prototype._parseSignature = function(data) {
      let signature = constants.PNG_SIGNATURE;
      for (let i = 0; i < signature.length; i++) {
        if (data[i] !== signature[i]) {
          this.error(new Error("Invalid file signature"));
          return;
        }
      }
      this.read(8, this._parseChunkBegin.bind(this));
    };
    Parser.prototype._parseChunkBegin = function(data) {
      let length = data.readUInt32BE(0);
      let type = data.readUInt32BE(4);
      let name = "";
      for (let i = 4; i < 8; i++) {
        name += String.fromCharCode(data[i]);
      }
      let ancillary = Boolean(data[4] & 32);
      if (!this._hasIHDR && type !== constants.TYPE_IHDR) {
        this.error(new Error("Expected IHDR on beggining"));
        return;
      }
      this._crc = new CrcCalculator();
      this._crc.write(Buffer.from(name));
      if (this._chunks[type]) {
        return this._chunks[type](length);
      }
      if (!ancillary) {
        this.error(new Error("Unsupported critical chunk type " + name));
        return;
      }
      this.read(length + 4, this._skipChunk.bind(this));
    };
    Parser.prototype._skipChunk = function() {
      this.read(8, this._parseChunkBegin.bind(this));
    };
    Parser.prototype._handleChunkEnd = function() {
      this.read(4, this._parseChunkEnd.bind(this));
    };
    Parser.prototype._parseChunkEnd = function(data) {
      let fileCrc = data.readInt32BE(0);
      let calcCrc = this._crc.crc32();
      if (this._options.checkCRC && calcCrc !== fileCrc) {
        this.error(new Error("Crc error - " + fileCrc + " - " + calcCrc));
        return;
      }
      if (!this._hasIEND) {
        this.read(8, this._parseChunkBegin.bind(this));
      }
    };
    Parser.prototype._handleIHDR = function(length) {
      this.read(length, this._parseIHDR.bind(this));
    };
    Parser.prototype._parseIHDR = function(data) {
      this._crc.write(data);
      let width = data.readUInt32BE(0);
      let height = data.readUInt32BE(4);
      let depth = data[8];
      let colorType = data[9];
      let compr = data[10];
      let filter = data[11];
      let interlace = data[12];
      if (depth !== 8 && depth !== 4 && depth !== 2 && depth !== 1 && depth !== 16) {
        this.error(new Error("Unsupported bit depth " + depth));
        return;
      }
      if (!(colorType in constants.COLORTYPE_TO_BPP_MAP)) {
        this.error(new Error("Unsupported color type"));
        return;
      }
      if (compr !== 0) {
        this.error(new Error("Unsupported compression method"));
        return;
      }
      if (filter !== 0) {
        this.error(new Error("Unsupported filter method"));
        return;
      }
      if (interlace !== 0 && interlace !== 1) {
        this.error(new Error("Unsupported interlace method"));
        return;
      }
      this._colorType = colorType;
      let bpp = constants.COLORTYPE_TO_BPP_MAP[this._colorType];
      this._hasIHDR = true;
      this.metadata({
        width,
        height,
        depth,
        interlace: Boolean(interlace),
        palette: Boolean(colorType & constants.COLORTYPE_PALETTE),
        color: Boolean(colorType & constants.COLORTYPE_COLOR),
        alpha: Boolean(colorType & constants.COLORTYPE_ALPHA),
        bpp,
        colorType
      });
      this._handleChunkEnd();
    };
    Parser.prototype._handlePLTE = function(length) {
      this.read(length, this._parsePLTE.bind(this));
    };
    Parser.prototype._parsePLTE = function(data) {
      this._crc.write(data);
      let entries = Math.floor(data.length / 3);
      for (let i = 0; i < entries; i++) {
        this._palette.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2], 255]);
      }
      this.palette(this._palette);
      this._handleChunkEnd();
    };
    Parser.prototype._handleTRNS = function(length) {
      this.simpleTransparency();
      this.read(length, this._parseTRNS.bind(this));
    };
    Parser.prototype._parseTRNS = function(data) {
      this._crc.write(data);
      if (this._colorType === constants.COLORTYPE_PALETTE_COLOR) {
        if (this._palette.length === 0) {
          this.error(new Error("Transparency chunk must be after palette"));
          return;
        }
        if (data.length > this._palette.length) {
          this.error(new Error("More transparent colors than palette size"));
          return;
        }
        for (let i = 0; i < data.length; i++) {
          this._palette[i][3] = data[i];
        }
        this.palette(this._palette);
      }
      if (this._colorType === constants.COLORTYPE_GRAYSCALE) {
        this.transColor([data.readUInt16BE(0)]);
      }
      if (this._colorType === constants.COLORTYPE_COLOR) {
        this.transColor([
          data.readUInt16BE(0),
          data.readUInt16BE(2),
          data.readUInt16BE(4)
        ]);
      }
      this._handleChunkEnd();
    };
    Parser.prototype._handleGAMA = function(length) {
      this.read(length, this._parseGAMA.bind(this));
    };
    Parser.prototype._parseGAMA = function(data) {
      this._crc.write(data);
      this.gamma(data.readUInt32BE(0) / constants.GAMMA_DIVISION);
      this._handleChunkEnd();
    };
    Parser.prototype._handleIDAT = function(length) {
      if (!this._emittedHeadersFinished) {
        this._emittedHeadersFinished = true;
        this.headersFinished();
      }
      this.read(-length, this._parseIDAT.bind(this, length));
    };
    Parser.prototype._parseIDAT = function(length, data) {
      this._crc.write(data);
      if (this._colorType === constants.COLORTYPE_PALETTE_COLOR && this._palette.length === 0) {
        throw new Error("Expected palette not found");
      }
      this.inflateData(data);
      let leftOverLength = length - data.length;
      if (leftOverLength > 0) {
        this._handleIDAT(leftOverLength);
      } else {
        this._handleChunkEnd();
      }
    };
    Parser.prototype._handleIEND = function(length) {
      this.read(length, this._parseIEND.bind(this));
    };
    Parser.prototype._parseIEND = function(data) {
      this._crc.write(data);
      this._hasIEND = true;
      this._handleChunkEnd();
      if (this.finished) {
        this.finished();
      }
    };
  }
});

// ../../node_modules/pngjs/lib/bitmapper.js
var require_bitmapper = __commonJS({
  "../../node_modules/pngjs/lib/bitmapper.js"(exports2) {
    "use strict";
    var interlaceUtils = require_interlace();
    var pixelBppMapper = [
      // 0 - dummy entry
      function() {
      },
      // 1 - L
      // 0: 0, 1: 0, 2: 0, 3: 0xff
      function(pxData, data, pxPos, rawPos) {
        if (rawPos === data.length) {
          throw new Error("Ran out of data");
        }
        let pixel = data[rawPos];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = 255;
      },
      // 2 - LA
      // 0: 0, 1: 0, 2: 0, 3: 1
      function(pxData, data, pxPos, rawPos) {
        if (rawPos + 1 >= data.length) {
          throw new Error("Ran out of data");
        }
        let pixel = data[rawPos];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = data[rawPos + 1];
      },
      // 3 - RGB
      // 0: 0, 1: 1, 2: 2, 3: 0xff
      function(pxData, data, pxPos, rawPos) {
        if (rawPos + 2 >= data.length) {
          throw new Error("Ran out of data");
        }
        pxData[pxPos] = data[rawPos];
        pxData[pxPos + 1] = data[rawPos + 1];
        pxData[pxPos + 2] = data[rawPos + 2];
        pxData[pxPos + 3] = 255;
      },
      // 4 - RGBA
      // 0: 0, 1: 1, 2: 2, 3: 3
      function(pxData, data, pxPos, rawPos) {
        if (rawPos + 3 >= data.length) {
          throw new Error("Ran out of data");
        }
        pxData[pxPos] = data[rawPos];
        pxData[pxPos + 1] = data[rawPos + 1];
        pxData[pxPos + 2] = data[rawPos + 2];
        pxData[pxPos + 3] = data[rawPos + 3];
      }
    ];
    var pixelBppCustomMapper = [
      // 0 - dummy entry
      function() {
      },
      // 1 - L
      // 0: 0, 1: 0, 2: 0, 3: 0xff
      function(pxData, pixelData, pxPos, maxBit) {
        let pixel = pixelData[0];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = maxBit;
      },
      // 2 - LA
      // 0: 0, 1: 0, 2: 0, 3: 1
      function(pxData, pixelData, pxPos) {
        let pixel = pixelData[0];
        pxData[pxPos] = pixel;
        pxData[pxPos + 1] = pixel;
        pxData[pxPos + 2] = pixel;
        pxData[pxPos + 3] = pixelData[1];
      },
      // 3 - RGB
      // 0: 0, 1: 1, 2: 2, 3: 0xff
      function(pxData, pixelData, pxPos, maxBit) {
        pxData[pxPos] = pixelData[0];
        pxData[pxPos + 1] = pixelData[1];
        pxData[pxPos + 2] = pixelData[2];
        pxData[pxPos + 3] = maxBit;
      },
      // 4 - RGBA
      // 0: 0, 1: 1, 2: 2, 3: 3
      function(pxData, pixelData, pxPos) {
        pxData[pxPos] = pixelData[0];
        pxData[pxPos + 1] = pixelData[1];
        pxData[pxPos + 2] = pixelData[2];
        pxData[pxPos + 3] = pixelData[3];
      }
    ];
    function bitRetriever(data, depth) {
      let leftOver = [];
      let i = 0;
      function split() {
        if (i === data.length) {
          throw new Error("Ran out of data");
        }
        let byte = data[i];
        i++;
        let byte8, byte7, byte6, byte5, byte4, byte3, byte2, byte1;
        switch (depth) {
          default:
            throw new Error("unrecognised depth");
          case 16:
            byte2 = data[i];
            i++;
            leftOver.push((byte << 8) + byte2);
            break;
          case 4:
            byte2 = byte & 15;
            byte1 = byte >> 4;
            leftOver.push(byte1, byte2);
            break;
          case 2:
            byte4 = byte & 3;
            byte3 = byte >> 2 & 3;
            byte2 = byte >> 4 & 3;
            byte1 = byte >> 6 & 3;
            leftOver.push(byte1, byte2, byte3, byte4);
            break;
          case 1:
            byte8 = byte & 1;
            byte7 = byte >> 1 & 1;
            byte6 = byte >> 2 & 1;
            byte5 = byte >> 3 & 1;
            byte4 = byte >> 4 & 1;
            byte3 = byte >> 5 & 1;
            byte2 = byte >> 6 & 1;
            byte1 = byte >> 7 & 1;
            leftOver.push(byte1, byte2, byte3, byte4, byte5, byte6, byte7, byte8);
            break;
        }
      }
      return {
        get: function(count) {
          while (leftOver.length < count) {
            split();
          }
          let returner = leftOver.slice(0, count);
          leftOver = leftOver.slice(count);
          return returner;
        },
        resetAfterLine: function() {
          leftOver.length = 0;
        },
        end: function() {
          if (i !== data.length) {
            throw new Error("extra data found");
          }
        }
      };
    }
    function mapImage8Bit(image, pxData, getPxPos, bpp, data, rawPos) {
      let imageWidth = image.width;
      let imageHeight = image.height;
      let imagePass = image.index;
      for (let y = 0; y < imageHeight; y++) {
        for (let x = 0; x < imageWidth; x++) {
          let pxPos = getPxPos(x, y, imagePass);
          pixelBppMapper[bpp](pxData, data, pxPos, rawPos);
          rawPos += bpp;
        }
      }
      return rawPos;
    }
    function mapImageCustomBit(image, pxData, getPxPos, bpp, bits, maxBit) {
      let imageWidth = image.width;
      let imageHeight = image.height;
      let imagePass = image.index;
      for (let y = 0; y < imageHeight; y++) {
        for (let x = 0; x < imageWidth; x++) {
          let pixelData = bits.get(bpp);
          let pxPos = getPxPos(x, y, imagePass);
          pixelBppCustomMapper[bpp](pxData, pixelData, pxPos, maxBit);
        }
        bits.resetAfterLine();
      }
    }
    exports2.dataToBitMap = function(data, bitmapInfo) {
      let width = bitmapInfo.width;
      let height = bitmapInfo.height;
      let depth = bitmapInfo.depth;
      let bpp = bitmapInfo.bpp;
      let interlace = bitmapInfo.interlace;
      let bits;
      if (depth !== 8) {
        bits = bitRetriever(data, depth);
      }
      let pxData;
      if (depth <= 8) {
        pxData = Buffer.alloc(width * height * 4);
      } else {
        pxData = new Uint16Array(width * height * 4);
      }
      let maxBit = Math.pow(2, depth) - 1;
      let rawPos = 0;
      let images;
      let getPxPos;
      if (interlace) {
        images = interlaceUtils.getImagePasses(width, height);
        getPxPos = interlaceUtils.getInterlaceIterator(width, height);
      } else {
        let nonInterlacedPxPos = 0;
        getPxPos = function() {
          let returner = nonInterlacedPxPos;
          nonInterlacedPxPos += 4;
          return returner;
        };
        images = [{ width, height }];
      }
      for (let imageIndex = 0; imageIndex < images.length; imageIndex++) {
        if (depth === 8) {
          rawPos = mapImage8Bit(
            images[imageIndex],
            pxData,
            getPxPos,
            bpp,
            data,
            rawPos
          );
        } else {
          mapImageCustomBit(
            images[imageIndex],
            pxData,
            getPxPos,
            bpp,
            bits,
            maxBit
          );
        }
      }
      if (depth === 8) {
        if (rawPos !== data.length) {
          throw new Error("extra data found");
        }
      } else {
        bits.end();
      }
      return pxData;
    };
  }
});

// ../../node_modules/pngjs/lib/format-normaliser.js
var require_format_normaliser = __commonJS({
  "../../node_modules/pngjs/lib/format-normaliser.js"(exports2, module2) {
    "use strict";
    function dePalette(indata, outdata, width, height, palette) {
      let pxPos = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let color = palette[indata[pxPos]];
          if (!color) {
            throw new Error("index " + indata[pxPos] + " not in palette");
          }
          for (let i = 0; i < 4; i++) {
            outdata[pxPos + i] = color[i];
          }
          pxPos += 4;
        }
      }
    }
    function replaceTransparentColor(indata, outdata, width, height, transColor) {
      let pxPos = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let makeTrans = false;
          if (transColor.length === 1) {
            if (transColor[0] === indata[pxPos]) {
              makeTrans = true;
            }
          } else if (transColor[0] === indata[pxPos] && transColor[1] === indata[pxPos + 1] && transColor[2] === indata[pxPos + 2]) {
            makeTrans = true;
          }
          if (makeTrans) {
            for (let i = 0; i < 4; i++) {
              outdata[pxPos + i] = 0;
            }
          }
          pxPos += 4;
        }
      }
    }
    function scaleDepth(indata, outdata, width, height, depth) {
      let maxOutSample = 255;
      let maxInSample = Math.pow(2, depth) - 1;
      let pxPos = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          for (let i = 0; i < 4; i++) {
            outdata[pxPos + i] = Math.floor(
              indata[pxPos + i] * maxOutSample / maxInSample + 0.5
            );
          }
          pxPos += 4;
        }
      }
    }
    module2.exports = function(indata, imageData) {
      let depth = imageData.depth;
      let width = imageData.width;
      let height = imageData.height;
      let colorType = imageData.colorType;
      let transColor = imageData.transColor;
      let palette = imageData.palette;
      let outdata = indata;
      if (colorType === 3) {
        dePalette(indata, outdata, width, height, palette);
      } else {
        if (transColor) {
          replaceTransparentColor(indata, outdata, width, height, transColor);
        }
        if (depth !== 8) {
          if (depth === 16) {
            outdata = Buffer.alloc(width * height * 4);
          }
          scaleDepth(indata, outdata, width, height, depth);
        }
      }
      return outdata;
    };
  }
});

// ../../node_modules/pngjs/lib/parser-async.js
var require_parser_async = __commonJS({
  "../../node_modules/pngjs/lib/parser-async.js"(exports2, module2) {
    "use strict";
    var util = require("util");
    var zlib = require("zlib");
    var ChunkStream = require_chunkstream();
    var FilterAsync = require_filter_parse_async();
    var Parser = require_parser();
    var bitmapper = require_bitmapper();
    var formatNormaliser = require_format_normaliser();
    var ParserAsync = module2.exports = function(options) {
      ChunkStream.call(this);
      this._parser = new Parser(options, {
        read: this.read.bind(this),
        error: this._handleError.bind(this),
        metadata: this._handleMetaData.bind(this),
        gamma: this.emit.bind(this, "gamma"),
        palette: this._handlePalette.bind(this),
        transColor: this._handleTransColor.bind(this),
        finished: this._finished.bind(this),
        inflateData: this._inflateData.bind(this),
        simpleTransparency: this._simpleTransparency.bind(this),
        headersFinished: this._headersFinished.bind(this)
      });
      this._options = options;
      this.writable = true;
      this._parser.start();
    };
    util.inherits(ParserAsync, ChunkStream);
    ParserAsync.prototype._handleError = function(err) {
      this.emit("error", err);
      this.writable = false;
      this.destroy();
      if (this._inflate && this._inflate.destroy) {
        this._inflate.destroy();
      }
      if (this._filter) {
        this._filter.destroy();
        this._filter.on("error", function() {
        });
      }
      this.errord = true;
    };
    ParserAsync.prototype._inflateData = function(data) {
      if (!this._inflate) {
        if (this._bitmapInfo.interlace) {
          this._inflate = zlib.createInflate();
          this._inflate.on("error", this.emit.bind(this, "error"));
          this._filter.on("complete", this._complete.bind(this));
          this._inflate.pipe(this._filter);
        } else {
          let rowSize = (this._bitmapInfo.width * this._bitmapInfo.bpp * this._bitmapInfo.depth + 7 >> 3) + 1;
          let imageSize = rowSize * this._bitmapInfo.height;
          let chunkSize = Math.max(imageSize, zlib.Z_MIN_CHUNK);
          this._inflate = zlib.createInflate({ chunkSize });
          let leftToInflate = imageSize;
          let emitError = this.emit.bind(this, "error");
          this._inflate.on("error", function(err) {
            if (!leftToInflate) {
              return;
            }
            emitError(err);
          });
          this._filter.on("complete", this._complete.bind(this));
          let filterWrite = this._filter.write.bind(this._filter);
          this._inflate.on("data", function(chunk) {
            if (!leftToInflate) {
              return;
            }
            if (chunk.length > leftToInflate) {
              chunk = chunk.slice(0, leftToInflate);
            }
            leftToInflate -= chunk.length;
            filterWrite(chunk);
          });
          this._inflate.on("end", this._filter.end.bind(this._filter));
        }
      }
      this._inflate.write(data);
    };
    ParserAsync.prototype._handleMetaData = function(metaData) {
      this._metaData = metaData;
      this._bitmapInfo = Object.create(metaData);
      this._filter = new FilterAsync(this._bitmapInfo);
    };
    ParserAsync.prototype._handleTransColor = function(transColor) {
      this._bitmapInfo.transColor = transColor;
    };
    ParserAsync.prototype._handlePalette = function(palette) {
      this._bitmapInfo.palette = palette;
    };
    ParserAsync.prototype._simpleTransparency = function() {
      this._metaData.alpha = true;
    };
    ParserAsync.prototype._headersFinished = function() {
      this.emit("metadata", this._metaData);
    };
    ParserAsync.prototype._finished = function() {
      if (this.errord) {
        return;
      }
      if (!this._inflate) {
        this.emit("error", "No Inflate block");
      } else {
        this._inflate.end();
      }
    };
    ParserAsync.prototype._complete = function(filteredData) {
      if (this.errord) {
        return;
      }
      let normalisedBitmapData;
      try {
        let bitmapData = bitmapper.dataToBitMap(filteredData, this._bitmapInfo);
        normalisedBitmapData = formatNormaliser(bitmapData, this._bitmapInfo);
        bitmapData = null;
      } catch (ex) {
        this._handleError(ex);
        return;
      }
      this.emit("parsed", normalisedBitmapData);
    };
  }
});

// ../../node_modules/pngjs/lib/bitpacker.js
var require_bitpacker = __commonJS({
  "../../node_modules/pngjs/lib/bitpacker.js"(exports2, module2) {
    "use strict";
    var constants = require_constants();
    module2.exports = function(dataIn, width, height, options) {
      let outHasAlpha = [constants.COLORTYPE_COLOR_ALPHA, constants.COLORTYPE_ALPHA].indexOf(
        options.colorType
      ) !== -1;
      if (options.colorType === options.inputColorType) {
        let bigEndian = (function() {
          let buffer = new ArrayBuffer(2);
          new DataView(buffer).setInt16(
            0,
            256,
            true
            /* littleEndian */
          );
          return new Int16Array(buffer)[0] !== 256;
        })();
        if (options.bitDepth === 8 || options.bitDepth === 16 && bigEndian) {
          return dataIn;
        }
      }
      let data = options.bitDepth !== 16 ? dataIn : new Uint16Array(dataIn.buffer);
      let maxValue = 255;
      let inBpp = constants.COLORTYPE_TO_BPP_MAP[options.inputColorType];
      if (inBpp === 4 && !options.inputHasAlpha) {
        inBpp = 3;
      }
      let outBpp = constants.COLORTYPE_TO_BPP_MAP[options.colorType];
      if (options.bitDepth === 16) {
        maxValue = 65535;
        outBpp *= 2;
      }
      let outData = Buffer.alloc(width * height * outBpp);
      let inIndex = 0;
      let outIndex = 0;
      let bgColor = options.bgColor || {};
      if (bgColor.red === void 0) {
        bgColor.red = maxValue;
      }
      if (bgColor.green === void 0) {
        bgColor.green = maxValue;
      }
      if (bgColor.blue === void 0) {
        bgColor.blue = maxValue;
      }
      function getRGBA() {
        let red;
        let green;
        let blue;
        let alpha = maxValue;
        switch (options.inputColorType) {
          case constants.COLORTYPE_COLOR_ALPHA:
            alpha = data[inIndex + 3];
            red = data[inIndex];
            green = data[inIndex + 1];
            blue = data[inIndex + 2];
            break;
          case constants.COLORTYPE_COLOR:
            red = data[inIndex];
            green = data[inIndex + 1];
            blue = data[inIndex + 2];
            break;
          case constants.COLORTYPE_ALPHA:
            alpha = data[inIndex + 1];
            red = data[inIndex];
            green = red;
            blue = red;
            break;
          case constants.COLORTYPE_GRAYSCALE:
            red = data[inIndex];
            green = red;
            blue = red;
            break;
          default:
            throw new Error(
              "input color type:" + options.inputColorType + " is not supported at present"
            );
        }
        if (options.inputHasAlpha) {
          if (!outHasAlpha) {
            alpha /= maxValue;
            red = Math.min(
              Math.max(Math.round((1 - alpha) * bgColor.red + alpha * red), 0),
              maxValue
            );
            green = Math.min(
              Math.max(Math.round((1 - alpha) * bgColor.green + alpha * green), 0),
              maxValue
            );
            blue = Math.min(
              Math.max(Math.round((1 - alpha) * bgColor.blue + alpha * blue), 0),
              maxValue
            );
          }
        }
        return { red, green, blue, alpha };
      }
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let rgba = getRGBA(data, inIndex);
          switch (options.colorType) {
            case constants.COLORTYPE_COLOR_ALPHA:
            case constants.COLORTYPE_COLOR:
              if (options.bitDepth === 8) {
                outData[outIndex] = rgba.red;
                outData[outIndex + 1] = rgba.green;
                outData[outIndex + 2] = rgba.blue;
                if (outHasAlpha) {
                  outData[outIndex + 3] = rgba.alpha;
                }
              } else {
                outData.writeUInt16BE(rgba.red, outIndex);
                outData.writeUInt16BE(rgba.green, outIndex + 2);
                outData.writeUInt16BE(rgba.blue, outIndex + 4);
                if (outHasAlpha) {
                  outData.writeUInt16BE(rgba.alpha, outIndex + 6);
                }
              }
              break;
            case constants.COLORTYPE_ALPHA:
            case constants.COLORTYPE_GRAYSCALE: {
              let grayscale = (rgba.red + rgba.green + rgba.blue) / 3;
              if (options.bitDepth === 8) {
                outData[outIndex] = grayscale;
                if (outHasAlpha) {
                  outData[outIndex + 1] = rgba.alpha;
                }
              } else {
                outData.writeUInt16BE(grayscale, outIndex);
                if (outHasAlpha) {
                  outData.writeUInt16BE(rgba.alpha, outIndex + 2);
                }
              }
              break;
            }
            default:
              throw new Error("unrecognised color Type " + options.colorType);
          }
          inIndex += inBpp;
          outIndex += outBpp;
        }
      }
      return outData;
    };
  }
});

// ../../node_modules/pngjs/lib/filter-pack.js
var require_filter_pack = __commonJS({
  "../../node_modules/pngjs/lib/filter-pack.js"(exports2, module2) {
    "use strict";
    var paethPredictor = require_paeth_predictor();
    function filterNone(pxData, pxPos, byteWidth, rawData, rawPos) {
      for (let x = 0; x < byteWidth; x++) {
        rawData[rawPos + x] = pxData[pxPos + x];
      }
    }
    function filterSumNone(pxData, pxPos, byteWidth) {
      let sum = 0;
      let length = pxPos + byteWidth;
      for (let i = pxPos; i < length; i++) {
        sum += Math.abs(pxData[i]);
      }
      return sum;
    }
    function filterSub(pxData, pxPos, byteWidth, rawData, rawPos, bpp) {
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let val = pxData[pxPos + x] - left;
        rawData[rawPos + x] = val;
      }
    }
    function filterSumSub(pxData, pxPos, byteWidth, bpp) {
      let sum = 0;
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let val = pxData[pxPos + x] - left;
        sum += Math.abs(val);
      }
      return sum;
    }
    function filterUp(pxData, pxPos, byteWidth, rawData, rawPos) {
      for (let x = 0; x < byteWidth; x++) {
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let val = pxData[pxPos + x] - up;
        rawData[rawPos + x] = val;
      }
    }
    function filterSumUp(pxData, pxPos, byteWidth) {
      let sum = 0;
      let length = pxPos + byteWidth;
      for (let x = pxPos; x < length; x++) {
        let up = pxPos > 0 ? pxData[x - byteWidth] : 0;
        let val = pxData[x] - up;
        sum += Math.abs(val);
      }
      return sum;
    }
    function filterAvg(pxData, pxPos, byteWidth, rawData, rawPos, bpp) {
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let val = pxData[pxPos + x] - (left + up >> 1);
        rawData[rawPos + x] = val;
      }
    }
    function filterSumAvg(pxData, pxPos, byteWidth, bpp) {
      let sum = 0;
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let val = pxData[pxPos + x] - (left + up >> 1);
        sum += Math.abs(val);
      }
      return sum;
    }
    function filterPaeth(pxData, pxPos, byteWidth, rawData, rawPos, bpp) {
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let upleft = pxPos > 0 && x >= bpp ? pxData[pxPos + x - (byteWidth + bpp)] : 0;
        let val = pxData[pxPos + x] - paethPredictor(left, up, upleft);
        rawData[rawPos + x] = val;
      }
    }
    function filterSumPaeth(pxData, pxPos, byteWidth, bpp) {
      let sum = 0;
      for (let x = 0; x < byteWidth; x++) {
        let left = x >= bpp ? pxData[pxPos + x - bpp] : 0;
        let up = pxPos > 0 ? pxData[pxPos + x - byteWidth] : 0;
        let upleft = pxPos > 0 && x >= bpp ? pxData[pxPos + x - (byteWidth + bpp)] : 0;
        let val = pxData[pxPos + x] - paethPredictor(left, up, upleft);
        sum += Math.abs(val);
      }
      return sum;
    }
    var filters = {
      0: filterNone,
      1: filterSub,
      2: filterUp,
      3: filterAvg,
      4: filterPaeth
    };
    var filterSums = {
      0: filterSumNone,
      1: filterSumSub,
      2: filterSumUp,
      3: filterSumAvg,
      4: filterSumPaeth
    };
    module2.exports = function(pxData, width, height, options, bpp) {
      let filterTypes;
      if (!("filterType" in options) || options.filterType === -1) {
        filterTypes = [0, 1, 2, 3, 4];
      } else if (typeof options.filterType === "number") {
        filterTypes = [options.filterType];
      } else {
        throw new Error("unrecognised filter types");
      }
      if (options.bitDepth === 16) {
        bpp *= 2;
      }
      let byteWidth = width * bpp;
      let rawPos = 0;
      let pxPos = 0;
      let rawData = Buffer.alloc((byteWidth + 1) * height);
      let sel = filterTypes[0];
      for (let y = 0; y < height; y++) {
        if (filterTypes.length > 1) {
          let min = Infinity;
          for (let i = 0; i < filterTypes.length; i++) {
            let sum = filterSums[filterTypes[i]](pxData, pxPos, byteWidth, bpp);
            if (sum < min) {
              sel = filterTypes[i];
              min = sum;
            }
          }
        }
        rawData[rawPos] = sel;
        rawPos++;
        filters[sel](pxData, pxPos, byteWidth, rawData, rawPos, bpp);
        rawPos += byteWidth;
        pxPos += byteWidth;
      }
      return rawData;
    };
  }
});

// ../../node_modules/pngjs/lib/packer.js
var require_packer = __commonJS({
  "../../node_modules/pngjs/lib/packer.js"(exports2, module2) {
    "use strict";
    var constants = require_constants();
    var CrcStream = require_crc();
    var bitPacker = require_bitpacker();
    var filter = require_filter_pack();
    var zlib = require("zlib");
    var Packer = module2.exports = function(options) {
      this._options = options;
      options.deflateChunkSize = options.deflateChunkSize || 32 * 1024;
      options.deflateLevel = options.deflateLevel != null ? options.deflateLevel : 9;
      options.deflateStrategy = options.deflateStrategy != null ? options.deflateStrategy : 3;
      options.inputHasAlpha = options.inputHasAlpha != null ? options.inputHasAlpha : true;
      options.deflateFactory = options.deflateFactory || zlib.createDeflate;
      options.bitDepth = options.bitDepth || 8;
      options.colorType = typeof options.colorType === "number" ? options.colorType : constants.COLORTYPE_COLOR_ALPHA;
      options.inputColorType = typeof options.inputColorType === "number" ? options.inputColorType : constants.COLORTYPE_COLOR_ALPHA;
      if ([
        constants.COLORTYPE_GRAYSCALE,
        constants.COLORTYPE_COLOR,
        constants.COLORTYPE_COLOR_ALPHA,
        constants.COLORTYPE_ALPHA
      ].indexOf(options.colorType) === -1) {
        throw new Error(
          "option color type:" + options.colorType + " is not supported at present"
        );
      }
      if ([
        constants.COLORTYPE_GRAYSCALE,
        constants.COLORTYPE_COLOR,
        constants.COLORTYPE_COLOR_ALPHA,
        constants.COLORTYPE_ALPHA
      ].indexOf(options.inputColorType) === -1) {
        throw new Error(
          "option input color type:" + options.inputColorType + " is not supported at present"
        );
      }
      if (options.bitDepth !== 8 && options.bitDepth !== 16) {
        throw new Error(
          "option bit depth:" + options.bitDepth + " is not supported at present"
        );
      }
    };
    Packer.prototype.getDeflateOptions = function() {
      return {
        chunkSize: this._options.deflateChunkSize,
        level: this._options.deflateLevel,
        strategy: this._options.deflateStrategy
      };
    };
    Packer.prototype.createDeflate = function() {
      return this._options.deflateFactory(this.getDeflateOptions());
    };
    Packer.prototype.filterData = function(data, width, height) {
      let packedData = bitPacker(data, width, height, this._options);
      let bpp = constants.COLORTYPE_TO_BPP_MAP[this._options.colorType];
      let filteredData = filter(packedData, width, height, this._options, bpp);
      return filteredData;
    };
    Packer.prototype._packChunk = function(type, data) {
      let len = data ? data.length : 0;
      let buf = Buffer.alloc(len + 12);
      buf.writeUInt32BE(len, 0);
      buf.writeUInt32BE(type, 4);
      if (data) {
        data.copy(buf, 8);
      }
      buf.writeInt32BE(
        CrcStream.crc32(buf.slice(4, buf.length - 4)),
        buf.length - 4
      );
      return buf;
    };
    Packer.prototype.packGAMA = function(gamma) {
      let buf = Buffer.alloc(4);
      buf.writeUInt32BE(Math.floor(gamma * constants.GAMMA_DIVISION), 0);
      return this._packChunk(constants.TYPE_gAMA, buf);
    };
    Packer.prototype.packIHDR = function(width, height) {
      let buf = Buffer.alloc(13);
      buf.writeUInt32BE(width, 0);
      buf.writeUInt32BE(height, 4);
      buf[8] = this._options.bitDepth;
      buf[9] = this._options.colorType;
      buf[10] = 0;
      buf[11] = 0;
      buf[12] = 0;
      return this._packChunk(constants.TYPE_IHDR, buf);
    };
    Packer.prototype.packIDAT = function(data) {
      return this._packChunk(constants.TYPE_IDAT, data);
    };
    Packer.prototype.packIEND = function() {
      return this._packChunk(constants.TYPE_IEND, null);
    };
  }
});

// ../../node_modules/pngjs/lib/packer-async.js
var require_packer_async = __commonJS({
  "../../node_modules/pngjs/lib/packer-async.js"(exports2, module2) {
    "use strict";
    var util = require("util");
    var Stream = require("stream");
    var constants = require_constants();
    var Packer = require_packer();
    var PackerAsync = module2.exports = function(opt) {
      Stream.call(this);
      let options = opt || {};
      this._packer = new Packer(options);
      this._deflate = this._packer.createDeflate();
      this.readable = true;
    };
    util.inherits(PackerAsync, Stream);
    PackerAsync.prototype.pack = function(data, width, height, gamma) {
      this.emit("data", Buffer.from(constants.PNG_SIGNATURE));
      this.emit("data", this._packer.packIHDR(width, height));
      if (gamma) {
        this.emit("data", this._packer.packGAMA(gamma));
      }
      let filteredData = this._packer.filterData(data, width, height);
      this._deflate.on("error", this.emit.bind(this, "error"));
      this._deflate.on(
        "data",
        function(compressedData) {
          this.emit("data", this._packer.packIDAT(compressedData));
        }.bind(this)
      );
      this._deflate.on(
        "end",
        function() {
          this.emit("data", this._packer.packIEND());
          this.emit("end");
        }.bind(this)
      );
      this._deflate.end(filteredData);
    };
  }
});

// ../../node_modules/pngjs/lib/sync-inflate.js
var require_sync_inflate = __commonJS({
  "../../node_modules/pngjs/lib/sync-inflate.js"(exports2, module2) {
    "use strict";
    var assert = require("assert").ok;
    var zlib = require("zlib");
    var util = require("util");
    var kMaxLength = require("buffer").kMaxLength;
    function Inflate(opts) {
      if (!(this instanceof Inflate)) {
        return new Inflate(opts);
      }
      if (opts && opts.chunkSize < zlib.Z_MIN_CHUNK) {
        opts.chunkSize = zlib.Z_MIN_CHUNK;
      }
      zlib.Inflate.call(this, opts);
      this._offset = this._offset === void 0 ? this._outOffset : this._offset;
      this._buffer = this._buffer || this._outBuffer;
      if (opts && opts.maxLength != null) {
        this._maxLength = opts.maxLength;
      }
    }
    function createInflate(opts) {
      return new Inflate(opts);
    }
    function _close(engine, callback) {
      if (callback) {
        process.nextTick(callback);
      }
      if (!engine._handle) {
        return;
      }
      engine._handle.close();
      engine._handle = null;
    }
    Inflate.prototype._processChunk = function(chunk, flushFlag, asyncCb) {
      if (typeof asyncCb === "function") {
        return zlib.Inflate._processChunk.call(this, chunk, flushFlag, asyncCb);
      }
      let self = this;
      let availInBefore = chunk && chunk.length;
      let availOutBefore = this._chunkSize - this._offset;
      let leftToInflate = this._maxLength;
      let inOff = 0;
      let buffers = [];
      let nread = 0;
      let error;
      this.on("error", function(err) {
        error = err;
      });
      function handleChunk(availInAfter, availOutAfter) {
        if (self._hadError) {
          return;
        }
        let have = availOutBefore - availOutAfter;
        assert(have >= 0, "have should not go down");
        if (have > 0) {
          let out = self._buffer.slice(self._offset, self._offset + have);
          self._offset += have;
          if (out.length > leftToInflate) {
            out = out.slice(0, leftToInflate);
          }
          buffers.push(out);
          nread += out.length;
          leftToInflate -= out.length;
          if (leftToInflate === 0) {
            return false;
          }
        }
        if (availOutAfter === 0 || self._offset >= self._chunkSize) {
          availOutBefore = self._chunkSize;
          self._offset = 0;
          self._buffer = Buffer.allocUnsafe(self._chunkSize);
        }
        if (availOutAfter === 0) {
          inOff += availInBefore - availInAfter;
          availInBefore = availInAfter;
          return true;
        }
        return false;
      }
      assert(this._handle, "zlib binding closed");
      let res;
      do {
        res = this._handle.writeSync(
          flushFlag,
          chunk,
          // in
          inOff,
          // in_off
          availInBefore,
          // in_len
          this._buffer,
          // out
          this._offset,
          //out_off
          availOutBefore
        );
        res = res || this._writeState;
      } while (!this._hadError && handleChunk(res[0], res[1]));
      if (this._hadError) {
        throw error;
      }
      if (nread >= kMaxLength) {
        _close(this);
        throw new RangeError(
          "Cannot create final Buffer. It would be larger than 0x" + kMaxLength.toString(16) + " bytes"
        );
      }
      let buf = Buffer.concat(buffers, nread);
      _close(this);
      return buf;
    };
    util.inherits(Inflate, zlib.Inflate);
    function zlibBufferSync(engine, buffer) {
      if (typeof buffer === "string") {
        buffer = Buffer.from(buffer);
      }
      if (!(buffer instanceof Buffer)) {
        throw new TypeError("Not a string or buffer");
      }
      let flushFlag = engine._finishFlushFlag;
      if (flushFlag == null) {
        flushFlag = zlib.Z_FINISH;
      }
      return engine._processChunk(buffer, flushFlag);
    }
    function inflateSync(buffer, opts) {
      return zlibBufferSync(new Inflate(opts), buffer);
    }
    module2.exports = exports2 = inflateSync;
    exports2.Inflate = Inflate;
    exports2.createInflate = createInflate;
    exports2.inflateSync = inflateSync;
  }
});

// ../../node_modules/pngjs/lib/sync-reader.js
var require_sync_reader = __commonJS({
  "../../node_modules/pngjs/lib/sync-reader.js"(exports2, module2) {
    "use strict";
    var SyncReader = module2.exports = function(buffer) {
      this._buffer = buffer;
      this._reads = [];
    };
    SyncReader.prototype.read = function(length, callback) {
      this._reads.push({
        length: Math.abs(length),
        // if length < 0 then at most this length
        allowLess: length < 0,
        func: callback
      });
    };
    SyncReader.prototype.process = function() {
      while (this._reads.length > 0 && this._buffer.length) {
        let read = this._reads[0];
        if (this._buffer.length && (this._buffer.length >= read.length || read.allowLess)) {
          this._reads.shift();
          let buf = this._buffer;
          this._buffer = buf.slice(read.length);
          read.func.call(this, buf.slice(0, read.length));
        } else {
          break;
        }
      }
      if (this._reads.length > 0) {
        return new Error("There are some read requests waitng on finished stream");
      }
      if (this._buffer.length > 0) {
        return new Error("unrecognised content at end of stream");
      }
    };
  }
});

// ../../node_modules/pngjs/lib/filter-parse-sync.js
var require_filter_parse_sync = __commonJS({
  "../../node_modules/pngjs/lib/filter-parse-sync.js"(exports2) {
    "use strict";
    var SyncReader = require_sync_reader();
    var Filter = require_filter_parse();
    exports2.process = function(inBuffer, bitmapInfo) {
      let outBuffers = [];
      let reader = new SyncReader(inBuffer);
      let filter = new Filter(bitmapInfo, {
        read: reader.read.bind(reader),
        write: function(bufferPart) {
          outBuffers.push(bufferPart);
        },
        complete: function() {
        }
      });
      filter.start();
      reader.process();
      return Buffer.concat(outBuffers);
    };
  }
});

// ../../node_modules/pngjs/lib/parser-sync.js
var require_parser_sync = __commonJS({
  "../../node_modules/pngjs/lib/parser-sync.js"(exports2, module2) {
    "use strict";
    var hasSyncZlib = true;
    var zlib = require("zlib");
    var inflateSync = require_sync_inflate();
    if (!zlib.deflateSync) {
      hasSyncZlib = false;
    }
    var SyncReader = require_sync_reader();
    var FilterSync = require_filter_parse_sync();
    var Parser = require_parser();
    var bitmapper = require_bitmapper();
    var formatNormaliser = require_format_normaliser();
    module2.exports = function(buffer, options) {
      if (!hasSyncZlib) {
        throw new Error(
          "To use the sync capability of this library in old node versions, please pin pngjs to v2.3.0"
        );
      }
      let err;
      function handleError(_err_) {
        err = _err_;
      }
      let metaData;
      function handleMetaData(_metaData_) {
        metaData = _metaData_;
      }
      function handleTransColor(transColor) {
        metaData.transColor = transColor;
      }
      function handlePalette(palette) {
        metaData.palette = palette;
      }
      function handleSimpleTransparency() {
        metaData.alpha = true;
      }
      let gamma;
      function handleGamma(_gamma_) {
        gamma = _gamma_;
      }
      let inflateDataList = [];
      function handleInflateData(inflatedData2) {
        inflateDataList.push(inflatedData2);
      }
      let reader = new SyncReader(buffer);
      let parser = new Parser(options, {
        read: reader.read.bind(reader),
        error: handleError,
        metadata: handleMetaData,
        gamma: handleGamma,
        palette: handlePalette,
        transColor: handleTransColor,
        inflateData: handleInflateData,
        simpleTransparency: handleSimpleTransparency
      });
      parser.start();
      reader.process();
      if (err) {
        throw err;
      }
      let inflateData = Buffer.concat(inflateDataList);
      inflateDataList.length = 0;
      let inflatedData;
      if (metaData.interlace) {
        inflatedData = zlib.inflateSync(inflateData);
      } else {
        let rowSize = (metaData.width * metaData.bpp * metaData.depth + 7 >> 3) + 1;
        let imageSize = rowSize * metaData.height;
        inflatedData = inflateSync(inflateData, {
          chunkSize: imageSize,
          maxLength: imageSize
        });
      }
      inflateData = null;
      if (!inflatedData || !inflatedData.length) {
        throw new Error("bad png - invalid inflate data response");
      }
      let unfilteredData = FilterSync.process(inflatedData, metaData);
      inflateData = null;
      let bitmapData = bitmapper.dataToBitMap(unfilteredData, metaData);
      unfilteredData = null;
      let normalisedBitmapData = formatNormaliser(bitmapData, metaData);
      metaData.data = normalisedBitmapData;
      metaData.gamma = gamma || 0;
      return metaData;
    };
  }
});

// ../../node_modules/pngjs/lib/packer-sync.js
var require_packer_sync = __commonJS({
  "../../node_modules/pngjs/lib/packer-sync.js"(exports2, module2) {
    "use strict";
    var hasSyncZlib = true;
    var zlib = require("zlib");
    if (!zlib.deflateSync) {
      hasSyncZlib = false;
    }
    var constants = require_constants();
    var Packer = require_packer();
    module2.exports = function(metaData, opt) {
      if (!hasSyncZlib) {
        throw new Error(
          "To use the sync capability of this library in old node versions, please pin pngjs to v2.3.0"
        );
      }
      let options = opt || {};
      let packer = new Packer(options);
      let chunks = [];
      chunks.push(Buffer.from(constants.PNG_SIGNATURE));
      chunks.push(packer.packIHDR(metaData.width, metaData.height));
      if (metaData.gamma) {
        chunks.push(packer.packGAMA(metaData.gamma));
      }
      let filteredData = packer.filterData(
        metaData.data,
        metaData.width,
        metaData.height
      );
      let compressedData = zlib.deflateSync(
        filteredData,
        packer.getDeflateOptions()
      );
      filteredData = null;
      if (!compressedData || !compressedData.length) {
        throw new Error("bad png - invalid compressed data response");
      }
      chunks.push(packer.packIDAT(compressedData));
      chunks.push(packer.packIEND());
      return Buffer.concat(chunks);
    };
  }
});

// ../../node_modules/pngjs/lib/png-sync.js
var require_png_sync = __commonJS({
  "../../node_modules/pngjs/lib/png-sync.js"(exports2) {
    "use strict";
    var parse = require_parser_sync();
    var pack = require_packer_sync();
    exports2.read = function(buffer, options) {
      return parse(buffer, options || {});
    };
    exports2.write = function(png, options) {
      return pack(png, options);
    };
  }
});

// ../../node_modules/pngjs/lib/png.js
var require_png = __commonJS({
  "../../node_modules/pngjs/lib/png.js"(exports2) {
    "use strict";
    var util = require("util");
    var Stream = require("stream");
    var Parser = require_parser_async();
    var Packer = require_packer_async();
    var PNGSync = require_png_sync();
    var PNG = exports2.PNG = function(options) {
      Stream.call(this);
      options = options || {};
      this.width = options.width | 0;
      this.height = options.height | 0;
      this.data = this.width > 0 && this.height > 0 ? Buffer.alloc(4 * this.width * this.height) : null;
      if (options.fill && this.data) {
        this.data.fill(0);
      }
      this.gamma = 0;
      this.readable = this.writable = true;
      this._parser = new Parser(options);
      this._parser.on("error", this.emit.bind(this, "error"));
      this._parser.on("close", this._handleClose.bind(this));
      this._parser.on("metadata", this._metadata.bind(this));
      this._parser.on("gamma", this._gamma.bind(this));
      this._parser.on(
        "parsed",
        function(data) {
          this.data = data;
          this.emit("parsed", data);
        }.bind(this)
      );
      this._packer = new Packer(options);
      this._packer.on("data", this.emit.bind(this, "data"));
      this._packer.on("end", this.emit.bind(this, "end"));
      this._parser.on("close", this._handleClose.bind(this));
      this._packer.on("error", this.emit.bind(this, "error"));
    };
    util.inherits(PNG, Stream);
    PNG.sync = PNGSync;
    PNG.prototype.pack = function() {
      if (!this.data || !this.data.length) {
        this.emit("error", "No data provided");
        return this;
      }
      process.nextTick(
        function() {
          this._packer.pack(this.data, this.width, this.height, this.gamma);
        }.bind(this)
      );
      return this;
    };
    PNG.prototype.parse = function(data, callback) {
      if (callback) {
        let onParsed, onError;
        onParsed = function(parsedData) {
          this.removeListener("error", onError);
          this.data = parsedData;
          callback(null, this);
        }.bind(this);
        onError = function(err) {
          this.removeListener("parsed", onParsed);
          callback(err, null);
        }.bind(this);
        this.once("parsed", onParsed);
        this.once("error", onError);
      }
      this.end(data);
      return this;
    };
    PNG.prototype.write = function(data) {
      this._parser.write(data);
      return true;
    };
    PNG.prototype.end = function(data) {
      this._parser.end(data);
    };
    PNG.prototype._metadata = function(metadata) {
      this.width = metadata.width;
      this.height = metadata.height;
      this.emit("metadata", metadata);
    };
    PNG.prototype._gamma = function(gamma) {
      this.gamma = gamma;
    };
    PNG.prototype._handleClose = function() {
      if (!this._parser.writable && !this._packer.readable) {
        this.emit("close");
      }
    };
    PNG.bitblt = function(src, dst, srcX, srcY, width, height, deltaX, deltaY) {
      srcX |= 0;
      srcY |= 0;
      width |= 0;
      height |= 0;
      deltaX |= 0;
      deltaY |= 0;
      if (srcX > src.width || srcY > src.height || srcX + width > src.width || srcY + height > src.height) {
        throw new Error("bitblt reading outside image");
      }
      if (deltaX > dst.width || deltaY > dst.height || deltaX + width > dst.width || deltaY + height > dst.height) {
        throw new Error("bitblt writing outside image");
      }
      for (let y = 0; y < height; y++) {
        src.data.copy(
          dst.data,
          (deltaY + y) * dst.width + deltaX << 2,
          (srcY + y) * src.width + srcX << 2,
          (srcY + y) * src.width + srcX + width << 2
        );
      }
    };
    PNG.prototype.bitblt = function(dst, srcX, srcY, width, height, deltaX, deltaY) {
      PNG.bitblt(this, dst, srcX, srcY, width, height, deltaX, deltaY);
      return this;
    };
    PNG.adjustGamma = function(src) {
      if (src.gamma) {
        for (let y = 0; y < src.height; y++) {
          for (let x = 0; x < src.width; x++) {
            let idx = src.width * y + x << 2;
            for (let i = 0; i < 3; i++) {
              let sample = src.data[idx + i] / 255;
              sample = Math.pow(sample, 1 / 2.2 / src.gamma);
              src.data[idx + i] = Math.round(sample * 255);
            }
          }
        }
        src.gamma = 0;
      }
    };
    PNG.prototype.adjustGamma = function() {
      PNG.adjustGamma(this);
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/utils.js
var require_utils2 = __commonJS({
  "../../node_modules/qrcode/lib/renderer/utils.js"(exports2) {
    function hex2rgba(hex) {
      if (typeof hex === "number") {
        hex = hex.toString();
      }
      if (typeof hex !== "string") {
        throw new Error("Color should be defined as hex string");
      }
      let hexCode = hex.slice().replace("#", "").split("");
      if (hexCode.length < 3 || hexCode.length === 5 || hexCode.length > 8) {
        throw new Error("Invalid hex color: " + hex);
      }
      if (hexCode.length === 3 || hexCode.length === 4) {
        hexCode = Array.prototype.concat.apply([], hexCode.map(function(c) {
          return [c, c];
        }));
      }
      if (hexCode.length === 6) hexCode.push("F", "F");
      const hexValue = parseInt(hexCode.join(""), 16);
      return {
        r: hexValue >> 24 & 255,
        g: hexValue >> 16 & 255,
        b: hexValue >> 8 & 255,
        a: hexValue & 255,
        hex: "#" + hexCode.slice(0, 6).join("")
      };
    }
    exports2.getOptions = function getOptions(options) {
      if (!options) options = {};
      if (!options.color) options.color = {};
      const margin = typeof options.margin === "undefined" || options.margin === null || options.margin < 0 ? 4 : options.margin;
      const width = options.width && options.width >= 21 ? options.width : void 0;
      const scale = options.scale || 4;
      return {
        width,
        scale: width ? 4 : scale,
        margin,
        color: {
          dark: hex2rgba(options.color.dark || "#000000ff"),
          light: hex2rgba(options.color.light || "#ffffffff")
        },
        type: options.type,
        rendererOpts: options.rendererOpts || {}
      };
    };
    exports2.getScale = function getScale(qrSize, opts) {
      return opts.width && opts.width >= qrSize + opts.margin * 2 ? opts.width / (qrSize + opts.margin * 2) : opts.scale;
    };
    exports2.getImageWidth = function getImageWidth(qrSize, opts) {
      const scale = exports2.getScale(qrSize, opts);
      return Math.floor((qrSize + opts.margin * 2) * scale);
    };
    exports2.qrToImageData = function qrToImageData(imgData, qr, opts) {
      const size = qr.modules.size;
      const data = qr.modules.data;
      const scale = exports2.getScale(size, opts);
      const symbolSize = Math.floor((size + opts.margin * 2) * scale);
      const scaledMargin = opts.margin * scale;
      const palette = [opts.color.light, opts.color.dark];
      for (let i = 0; i < symbolSize; i++) {
        for (let j = 0; j < symbolSize; j++) {
          let posDst = (i * symbolSize + j) * 4;
          let pxColor = opts.color.light;
          if (i >= scaledMargin && j >= scaledMargin && i < symbolSize - scaledMargin && j < symbolSize - scaledMargin) {
            const iSrc = Math.floor((i - scaledMargin) / scale);
            const jSrc = Math.floor((j - scaledMargin) / scale);
            pxColor = palette[data[iSrc * size + jSrc] ? 1 : 0];
          }
          imgData[posDst++] = pxColor.r;
          imgData[posDst++] = pxColor.g;
          imgData[posDst++] = pxColor.b;
          imgData[posDst] = pxColor.a;
        }
      }
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/png.js
var require_png2 = __commonJS({
  "../../node_modules/qrcode/lib/renderer/png.js"(exports2) {
    var fs = require("fs");
    var PNG = require_png().PNG;
    var Utils = require_utils2();
    exports2.render = function render(qrData, options) {
      const opts = Utils.getOptions(options);
      const pngOpts = opts.rendererOpts;
      const size = Utils.getImageWidth(qrData.modules.size, opts);
      pngOpts.width = size;
      pngOpts.height = size;
      const pngImage = new PNG(pngOpts);
      Utils.qrToImageData(pngImage.data, qrData, opts);
      return pngImage;
    };
    exports2.renderToDataURL = function renderToDataURL(qrData, options, cb) {
      if (typeof cb === "undefined") {
        cb = options;
        options = void 0;
      }
      exports2.renderToBuffer(qrData, options, function(err, output) {
        if (err) cb(err);
        let url = "data:image/png;base64,";
        url += output.toString("base64");
        cb(null, url);
      });
    };
    exports2.renderToBuffer = function renderToBuffer(qrData, options, cb) {
      if (typeof cb === "undefined") {
        cb = options;
        options = void 0;
      }
      const png = exports2.render(qrData, options);
      const buffer = [];
      png.on("error", cb);
      png.on("data", function(data) {
        buffer.push(data);
      });
      png.on("end", function() {
        cb(null, Buffer.concat(buffer));
      });
      png.pack();
    };
    exports2.renderToFile = function renderToFile(path, qrData, options, cb) {
      if (typeof cb === "undefined") {
        cb = options;
        options = void 0;
      }
      let called = false;
      const done = (...args) => {
        if (called) return;
        called = true;
        cb.apply(null, args);
      };
      const stream = fs.createWriteStream(path);
      stream.on("error", done);
      stream.on("close", done);
      exports2.renderToFileStream(stream, qrData, options);
    };
    exports2.renderToFileStream = function renderToFileStream(stream, qrData, options) {
      const png = exports2.render(qrData, options);
      png.pack().pipe(stream);
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/utf8.js
var require_utf8 = __commonJS({
  "../../node_modules/qrcode/lib/renderer/utf8.js"(exports2) {
    var Utils = require_utils2();
    var BLOCK_CHAR = {
      WW: " ",
      WB: "\u2584",
      BB: "\u2588",
      BW: "\u2580"
    };
    var INVERTED_BLOCK_CHAR = {
      BB: " ",
      BW: "\u2584",
      WW: "\u2588",
      WB: "\u2580"
    };
    function getBlockChar(top, bottom, blocks) {
      if (top && bottom) return blocks.BB;
      if (top && !bottom) return blocks.BW;
      if (!top && bottom) return blocks.WB;
      return blocks.WW;
    }
    exports2.render = function(qrData, options, cb) {
      const opts = Utils.getOptions(options);
      let blocks = BLOCK_CHAR;
      if (opts.color.dark.hex === "#ffffff" || opts.color.light.hex === "#000000") {
        blocks = INVERTED_BLOCK_CHAR;
      }
      const size = qrData.modules.size;
      const data = qrData.modules.data;
      let output = "";
      let hMargin = Array(size + opts.margin * 2 + 1).join(blocks.WW);
      hMargin = Array(opts.margin / 2 + 1).join(hMargin + "\n");
      const vMargin = Array(opts.margin + 1).join(blocks.WW);
      output += hMargin;
      for (let i = 0; i < size; i += 2) {
        output += vMargin;
        for (let j = 0; j < size; j++) {
          const topModule = data[i * size + j];
          const bottomModule = data[(i + 1) * size + j];
          output += getBlockChar(topModule, bottomModule, blocks);
        }
        output += vMargin + "\n";
      }
      output += hMargin.slice(0, -1);
      if (typeof cb === "function") {
        cb(null, output);
      }
      return output;
    };
    exports2.renderToFile = function renderToFile(path, qrData, options, cb) {
      if (typeof cb === "undefined") {
        cb = options;
        options = void 0;
      }
      const fs = require("fs");
      const utf8 = exports2.render(qrData, options);
      fs.writeFile(path, utf8, cb);
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/terminal/terminal.js
var require_terminal = __commonJS({
  "../../node_modules/qrcode/lib/renderer/terminal/terminal.js"(exports2) {
    exports2.render = function(qrData, options, cb) {
      const size = qrData.modules.size;
      const data = qrData.modules.data;
      const black = "\x1B[40m  \x1B[0m";
      const white = "\x1B[47m  \x1B[0m";
      let output = "";
      const hMargin = Array(size + 3).join(white);
      const vMargin = Array(2).join(white);
      output += hMargin + "\n";
      for (let i = 0; i < size; ++i) {
        output += white;
        for (let j = 0; j < size; j++) {
          output += data[i * size + j] ? black : white;
        }
        output += vMargin + "\n";
      }
      output += hMargin + "\n";
      if (typeof cb === "function") {
        cb(null, output);
      }
      return output;
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/terminal/terminal-small.js
var require_terminal_small = __commonJS({
  "../../node_modules/qrcode/lib/renderer/terminal/terminal-small.js"(exports2) {
    var backgroundWhite = "\x1B[47m";
    var backgroundBlack = "\x1B[40m";
    var foregroundWhite = "\x1B[37m";
    var foregroundBlack = "\x1B[30m";
    var reset = "\x1B[0m";
    var lineSetupNormal = backgroundWhite + foregroundBlack;
    var lineSetupInverse = backgroundBlack + foregroundWhite;
    var createPalette = function(lineSetup, foregroundWhite2, foregroundBlack2) {
      return {
        // 1 ... white, 2 ... black, 0 ... transparent (default)
        "00": reset + " " + lineSetup,
        "01": reset + foregroundWhite2 + "\u2584" + lineSetup,
        "02": reset + foregroundBlack2 + "\u2584" + lineSetup,
        10: reset + foregroundWhite2 + "\u2580" + lineSetup,
        11: " ",
        12: "\u2584",
        20: reset + foregroundBlack2 + "\u2580" + lineSetup,
        21: "\u2580",
        22: "\u2588"
      };
    };
    var mkCodePixel = function(modules, size, x, y) {
      const sizePlus = size + 1;
      if (x >= sizePlus || y >= sizePlus || y < -1 || x < -1) return "0";
      if (x >= size || y >= size || y < 0 || x < 0) return "1";
      const idx = y * size + x;
      return modules[idx] ? "2" : "1";
    };
    var mkCode = function(modules, size, x, y) {
      return mkCodePixel(modules, size, x, y) + mkCodePixel(modules, size, x, y + 1);
    };
    exports2.render = function(qrData, options, cb) {
      const size = qrData.modules.size;
      const data = qrData.modules.data;
      const inverse = !!(options && options.inverse);
      const lineSetup = options && options.inverse ? lineSetupInverse : lineSetupNormal;
      const white = inverse ? foregroundBlack : foregroundWhite;
      const black = inverse ? foregroundWhite : foregroundBlack;
      const palette = createPalette(lineSetup, white, black);
      const newLine = reset + "\n" + lineSetup;
      let output = lineSetup;
      for (let y = -1; y < size + 1; y += 2) {
        for (let x = -1; x < size; x++) {
          output += palette[mkCode(data, size, x, y)];
        }
        output += palette[mkCode(data, size, size, y)] + newLine;
      }
      output += reset;
      if (typeof cb === "function") {
        cb(null, output);
      }
      return output;
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/terminal.js
var require_terminal2 = __commonJS({
  "../../node_modules/qrcode/lib/renderer/terminal.js"(exports2) {
    var big = require_terminal();
    var small = require_terminal_small();
    exports2.render = function(qrData, options, cb) {
      if (options && options.small) {
        return small.render(qrData, options, cb);
      }
      return big.render(qrData, options, cb);
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/svg-tag.js
var require_svg_tag = __commonJS({
  "../../node_modules/qrcode/lib/renderer/svg-tag.js"(exports2) {
    var Utils = require_utils2();
    function getColorAttrib(color, attrib) {
      const alpha = color.a / 255;
      const str = attrib + '="' + color.hex + '"';
      return alpha < 1 ? str + " " + attrib + '-opacity="' + alpha.toFixed(2).slice(1) + '"' : str;
    }
    function svgCmd(cmd, x, y) {
      let str = cmd + x;
      if (typeof y !== "undefined") str += " " + y;
      return str;
    }
    function qrToPath(data, size, margin) {
      let path = "";
      let moveBy = 0;
      let newRow = false;
      let lineLength = 0;
      for (let i = 0; i < data.length; i++) {
        const col = Math.floor(i % size);
        const row = Math.floor(i / size);
        if (!col && !newRow) newRow = true;
        if (data[i]) {
          lineLength++;
          if (!(i > 0 && col > 0 && data[i - 1])) {
            path += newRow ? svgCmd("M", col + margin, 0.5 + row + margin) : svgCmd("m", moveBy, 0);
            moveBy = 0;
            newRow = false;
          }
          if (!(col + 1 < size && data[i + 1])) {
            path += svgCmd("h", lineLength);
            lineLength = 0;
          }
        } else {
          moveBy++;
        }
      }
      return path;
    }
    exports2.render = function render(qrData, options, cb) {
      const opts = Utils.getOptions(options);
      const size = qrData.modules.size;
      const data = qrData.modules.data;
      const qrcodesize = size + opts.margin * 2;
      const bg = !opts.color.light.a ? "" : "<path " + getColorAttrib(opts.color.light, "fill") + ' d="M0 0h' + qrcodesize + "v" + qrcodesize + 'H0z"/>';
      const path = "<path " + getColorAttrib(opts.color.dark, "stroke") + ' d="' + qrToPath(data, size, opts.margin) + '"/>';
      const viewBox = 'viewBox="0 0 ' + qrcodesize + " " + qrcodesize + '"';
      const width = !opts.width ? "" : 'width="' + opts.width + '" height="' + opts.width + '" ';
      const svgTag = '<svg xmlns="http://www.w3.org/2000/svg" ' + width + viewBox + ' shape-rendering="crispEdges">' + bg + path + "</svg>\n";
      if (typeof cb === "function") {
        cb(null, svgTag);
      }
      return svgTag;
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/svg.js
var require_svg = __commonJS({
  "../../node_modules/qrcode/lib/renderer/svg.js"(exports2) {
    var svgTagRenderer = require_svg_tag();
    exports2.render = svgTagRenderer.render;
    exports2.renderToFile = function renderToFile(path, qrData, options, cb) {
      if (typeof cb === "undefined") {
        cb = options;
        options = void 0;
      }
      const fs = require("fs");
      const svgTag = exports2.render(qrData, options);
      const xmlStr = '<?xml version="1.0" encoding="utf-8"?><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">' + svgTag;
      fs.writeFile(path, xmlStr, cb);
    };
  }
});

// ../../node_modules/qrcode/lib/renderer/canvas.js
var require_canvas = __commonJS({
  "../../node_modules/qrcode/lib/renderer/canvas.js"(exports2) {
    var Utils = require_utils2();
    function clearCanvas(ctx, canvas, size) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!canvas.style) canvas.style = {};
      canvas.height = size;
      canvas.width = size;
      canvas.style.height = size + "px";
      canvas.style.width = size + "px";
    }
    function getCanvasElement() {
      try {
        return document.createElement("canvas");
      } catch (e) {
        throw new Error("You need to specify a canvas element");
      }
    }
    exports2.render = function render(qrData, canvas, options) {
      let opts = options;
      let canvasEl = canvas;
      if (typeof opts === "undefined" && (!canvas || !canvas.getContext)) {
        opts = canvas;
        canvas = void 0;
      }
      if (!canvas) {
        canvasEl = getCanvasElement();
      }
      opts = Utils.getOptions(opts);
      const size = Utils.getImageWidth(qrData.modules.size, opts);
      const ctx = canvasEl.getContext("2d");
      const image = ctx.createImageData(size, size);
      Utils.qrToImageData(image.data, qrData, opts);
      clearCanvas(ctx, canvasEl, size);
      ctx.putImageData(image, 0, 0);
      return canvasEl;
    };
    exports2.renderToDataURL = function renderToDataURL(qrData, canvas, options) {
      let opts = options;
      if (typeof opts === "undefined" && (!canvas || !canvas.getContext)) {
        opts = canvas;
        canvas = void 0;
      }
      if (!opts) opts = {};
      const canvasEl = exports2.render(qrData, canvas, opts);
      const type = opts.type || "image/png";
      const rendererOpts = opts.rendererOpts || {};
      return canvasEl.toDataURL(type, rendererOpts.quality);
    };
  }
});

// ../../node_modules/qrcode/lib/browser.js
var require_browser = __commonJS({
  "../../node_modules/qrcode/lib/browser.js"(exports2) {
    var canPromise = require_can_promise();
    var QRCode = require_qrcode();
    var CanvasRenderer = require_canvas();
    var SvgRenderer = require_svg_tag();
    function renderCanvas(renderFunc, canvas, text, opts, cb) {
      const args = [].slice.call(arguments, 1);
      const argsNum = args.length;
      const isLastArgCb = typeof args[argsNum - 1] === "function";
      if (!isLastArgCb && !canPromise()) {
        throw new Error("Callback required as last argument");
      }
      if (isLastArgCb) {
        if (argsNum < 2) {
          throw new Error("Too few arguments provided");
        }
        if (argsNum === 2) {
          cb = text;
          text = canvas;
          canvas = opts = void 0;
        } else if (argsNum === 3) {
          if (canvas.getContext && typeof cb === "undefined") {
            cb = opts;
            opts = void 0;
          } else {
            cb = opts;
            opts = text;
            text = canvas;
            canvas = void 0;
          }
        }
      } else {
        if (argsNum < 1) {
          throw new Error("Too few arguments provided");
        }
        if (argsNum === 1) {
          text = canvas;
          canvas = opts = void 0;
        } else if (argsNum === 2 && !canvas.getContext) {
          opts = text;
          text = canvas;
          canvas = void 0;
        }
        return new Promise(function(resolve, reject) {
          try {
            const data = QRCode.create(text, opts);
            resolve(renderFunc(data, canvas, opts));
          } catch (e) {
            reject(e);
          }
        });
      }
      try {
        const data = QRCode.create(text, opts);
        cb(null, renderFunc(data, canvas, opts));
      } catch (e) {
        cb(e);
      }
    }
    exports2.create = QRCode.create;
    exports2.toCanvas = renderCanvas.bind(null, CanvasRenderer.render);
    exports2.toDataURL = renderCanvas.bind(null, CanvasRenderer.renderToDataURL);
    exports2.toString = renderCanvas.bind(null, function(data, _, opts) {
      return SvgRenderer.render(data, opts);
    });
  }
});

// ../../node_modules/qrcode/lib/server.js
var require_server = __commonJS({
  "../../node_modules/qrcode/lib/server.js"(exports2) {
    var canPromise = require_can_promise();
    var QRCode = require_qrcode();
    var PngRenderer = require_png2();
    var Utf8Renderer = require_utf8();
    var TerminalRenderer = require_terminal2();
    var SvgRenderer = require_svg();
    function checkParams(text, opts, cb) {
      if (typeof text === "undefined") {
        throw new Error("String required as first argument");
      }
      if (typeof cb === "undefined") {
        cb = opts;
        opts = {};
      }
      if (typeof cb !== "function") {
        if (!canPromise()) {
          throw new Error("Callback required as last argument");
        } else {
          opts = cb || {};
          cb = null;
        }
      }
      return {
        opts,
        cb
      };
    }
    function getTypeFromFilename(path) {
      return path.slice((path.lastIndexOf(".") - 1 >>> 0) + 2).toLowerCase();
    }
    function getRendererFromType(type) {
      switch (type) {
        case "svg":
          return SvgRenderer;
        case "txt":
        case "utf8":
          return Utf8Renderer;
        case "png":
        case "image/png":
        default:
          return PngRenderer;
      }
    }
    function getStringRendererFromType(type) {
      switch (type) {
        case "svg":
          return SvgRenderer;
        case "terminal":
          return TerminalRenderer;
        case "utf8":
        default:
          return Utf8Renderer;
      }
    }
    function render(renderFunc, text, params) {
      if (!params.cb) {
        return new Promise(function(resolve, reject) {
          try {
            const data = QRCode.create(text, params.opts);
            return renderFunc(data, params.opts, function(err, data2) {
              return err ? reject(err) : resolve(data2);
            });
          } catch (e) {
            reject(e);
          }
        });
      }
      try {
        const data = QRCode.create(text, params.opts);
        return renderFunc(data, params.opts, params.cb);
      } catch (e) {
        params.cb(e);
      }
    }
    exports2.create = QRCode.create;
    exports2.toCanvas = require_browser().toCanvas;
    exports2.toString = function toString(text, opts, cb) {
      const params = checkParams(text, opts, cb);
      const type = params.opts ? params.opts.type : void 0;
      const renderer = getStringRendererFromType(type);
      return render(renderer.render, text, params);
    };
    exports2.toDataURL = function toDataURL(text, opts, cb) {
      const params = checkParams(text, opts, cb);
      const renderer = getRendererFromType(params.opts.type);
      return render(renderer.renderToDataURL, text, params);
    };
    exports2.toBuffer = function toBuffer(text, opts, cb) {
      const params = checkParams(text, opts, cb);
      const renderer = getRendererFromType(params.opts.type);
      return render(renderer.renderToBuffer, text, params);
    };
    exports2.toFile = function toFile(path, text, opts, cb) {
      if (typeof path !== "string" || !(typeof text === "string" || typeof text === "object")) {
        throw new Error("Invalid argument");
      }
      if (arguments.length < 3 && !canPromise()) {
        throw new Error("Too few arguments provided");
      }
      const params = checkParams(text, opts, cb);
      const type = params.opts.type || getTypeFromFilename(path);
      const renderer = getRendererFromType(type);
      const renderToFile = renderer.renderToFile.bind(null, path);
      return render(renderToFile, text, params);
    };
    exports2.toFileStream = function toFileStream(stream, text, opts) {
      if (arguments.length < 2) {
        throw new Error("Too few arguments provided");
      }
      const params = checkParams(text, opts, stream.emit.bind(stream, "error"));
      const renderer = getRendererFromType("png");
      const renderToFileStream = renderer.renderToFileStream.bind(null, stream);
      render(renderToFileStream, text, params);
    };
  }
});

// ../../node_modules/qrcode/lib/index.js
var require_lib = __commonJS({
  "../../node_modules/qrcode/lib/index.js"(exports2, module2) {
    module2.exports = require_server();
  }
});

// src/media.cjs
var require_media = __commonJS({
  "src/media.cjs"(exports2, module2) {
    var { createCipheriv, createDecipheriv, createHash, randomBytes } = require("node:crypto");
    var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
    var CDN_ORIGIN = "https://novac2c.cdn.weixin.qq.com";
    var error = (code, message) => Object.assign(new Error(message), { code });
    function imageExtension(bytes) {
      if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
      if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
      if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
      throw error("INVALID_IMAGE", "\u4EC5\u652F\u6301 PNG\u3001JPEG \u6216 WebP \u56FE\u7247\u3002");
    }
    function imageBytes(base64) {
      if (typeof base64 !== "string" || !base64 || base64.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4)
        throw error("INVALID_IMAGE", "\u6BCF\u5F20\u56FE\u7247\u987B\u4E3A 1 \u5B57\u8282\u81F3 5 MiB\u3002");
      const bytes = Buffer.from(base64, "base64");
      if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || bytes.toString("base64") !== base64)
        throw error("INVALID_IMAGE", "\u56FE\u7247\u6570\u636E\u65E0\u6548\u6216\u8D85\u8FC7 5 MiB\u3002");
      imageExtension(bytes);
      return bytes;
    }
    function imageKey(item) {
      if (typeof item.aeskey === "string" && /^[a-f\d]{32}$/i.test(item.aeskey)) return Buffer.from(item.aeskey, "hex");
      const encoded = item.media?.aes_key;
      if (typeof encoded !== "string" || encoded.length > 64) throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u7F3A\u5C11\u89E3\u5BC6\u5BC6\u94A5\u3002");
      const decoded = Buffer.from(encoded, "base64");
      if (decoded.toString("base64") !== encoded) throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u5BC6\u94A5\u7F16\u7801\u65E0\u6548\u3002");
      if (decoded.length === 16) return decoded;
      if (decoded.length === 32 && /^[a-f\d]{32}$/i.test(decoded.toString("ascii"))) return Buffer.from(decoded.toString("ascii"), "hex");
      throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u5BC6\u94A5\u7F16\u7801\u65E0\u6548\u3002");
    }
    async function readBounded(response, limit) {
      if (Number(response.headers.get("content-length")) > limit) {
        await response.body?.cancel();
        throw error("IMAGE_TOO_LARGE", "\u5FAE\u4FE1\u56FE\u7247\u8D85\u8FC7 5 MiB\u3002");
      }
      if (!response.body) throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u5185\u5BB9\u4E3A\u7A7A\u3002");
      const reader = response.body.getReader(), chunks = [];
      let size = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > limit) {
            await reader.cancel();
            throw error("IMAGE_TOO_LARGE", "\u5FAE\u4FE1\u56FE\u7247\u8D85\u8FC7 5 MiB\u3002");
          }
          chunks.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      return Buffer.concat(chunks);
    }
    function prepareImage(bytes) {
      const key = randomBytes(16), cipher = createCipheriv("aes-128-ecb", key, null);
      return {
        keyHex: key.toString("hex"),
        fileKey: randomBytes(16).toString("hex"),
        md5: createHash("md5").update(bytes).digest("hex"),
        ciphertext: Buffer.concat([cipher.update(bytes), cipher.final()])
      };
    }
    function decryptImage(bytes, item) {
      try {
        const decipher = createDecipheriv("aes-128-ecb", imageKey(item), null);
        const plain = Buffer.concat([decipher.update(bytes), decipher.final()]);
        if (!plain.length || plain.length > MAX_IMAGE_BYTES) throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u5927\u5C0F\u65E0\u6548\u3002");
        imageExtension(plain);
        return plain;
      } catch (err) {
        if (err.code === "INVALID_IMAGE") throw err;
        throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u89E3\u5BC6\u5931\u8D25\uFF0C\u8BF7\u91CD\u65B0\u53D1\u9001\u3002");
      }
    }
    module2.exports = { MAX_IMAGE_BYTES, CDN_ORIGIN, imageBytes, imageExtension, readBounded, prepareImage, decryptImage };
  }
});

// src/ilink.cjs
var require_ilink = __commonJS({
  "src/ilink.cjs"(exports2, module2) {
    var { randomBytes } = require("node:crypto");
    var { MAX_IMAGE_BYTES, CDN_ORIGIN, imageExtension, readBounded, prepareImage, decryptImage } = require_media();
    var VERSION = "0.2.0";
    var AUTH_ORIGIN = "https://ilinkai.weixin.qq.com";
    function error(code, message) {
      return Object.assign(new Error(message), { code });
    }
    function tencentUrl(value, originOnly = false) {
      let url;
      try {
        url = new URL(value);
      } catch {
        throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u8FD4\u56DE\u4E86\u65E0\u6548\u5730\u5740\u3002");
      }
      if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443" || !(url.hostname === "weixin.qq.com" || url.hostname.endsWith(".weixin.qq.com")) || originOnly && (url.pathname !== "/" || url.search || url.hash))
        throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u5730\u5740\u5FC5\u987B\u662F\u817E\u8BAF\u7684 HTTPS \u57DF\u540D\u3002");
      return url;
    }
    var IlinkClient = class {
      constructor({ baseUrl = AUTH_ORIGIN, token, fetchImpl = fetch } = {}) {
        this.origin = tencentUrl(baseUrl, true).origin;
        this.token = token;
        this.fetch = fetchImpl;
      }
      async request(path, { body, signal, timeout = 35e3, authenticated = !!this.token } = {}) {
        const headers = {
          "iLink-App-Id": "bot",
          "iLink-App-ClientVersion": "259",
          "X-WECHAT-UIN": Buffer.from(String(randomBytes(4).readUInt32BE())).toString("base64")
        };
        if (body !== void 0) {
          headers["Content-Type"] = "application/json";
          headers.AuthorizationType = "ilink_bot_token";
        }
        if (authenticated) {
          if (!this.token) throw error("NOT_CONNECTED", "\u8BF7\u5148\u626B\u7801\u767B\u5F55\u3002");
          headers.Authorization = `Bearer ${this.token}`;
        }
        const deadline = AbortSignal.timeout(timeout);
        const combined = signal ? AbortSignal.any([signal, deadline]) : deadline;
        let response;
        try {
          response = await this.fetch(new URL(path, `${this.origin}/`), {
            method: body === void 0 ? "GET" : "POST",
            headers,
            body: body === void 0 ? void 0 : JSON.stringify(body),
            signal: combined,
            redirect: "manual"
          });
        } catch (err) {
          const code = signal?.aborted ? "CANCELLED" : deadline.aborted || err?.name === "TimeoutError" ? "TIMEOUT" : "NETWORK_ERROR";
          throw error(code, code === "TIMEOUT" ? "\u5FAE\u4FE1\u8BF7\u6C42\u7B49\u5F85\u8D85\u65F6\u3002" : "\u5FAE\u4FE1\u8BF7\u6C42\u4E2D\u65AD\uFF0C\u8BF7\u67E5\u770B\u8FDE\u63A5\u72B6\u6001\u3002");
        }
        if (!response.ok) throw error("HTTP_ERROR", `\u5FAE\u4FE1\u63A5\u53E3\u8FD4\u56DE HTTP ${response.status}\u3002`);
        if (!response.body) throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u8FD4\u56DE\u7A7A\u54CD\u5E94\u3002");
        const reader = response.body.getReader();
        let bytes = 0;
        const chunks = [];
        try {
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            bytes += part.value.byteLength;
            if (bytes > 4 * 1024 * 1024) {
              await reader.cancel();
              throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u54CD\u5E94\u8FC7\u5927\u3002");
            }
            chunks.push(Buffer.from(part.value));
          }
        } catch (err) {
          if (err.code) throw err;
          throw error("NETWORK_ERROR", "\u5FAE\u4FE1\u54CD\u5E94\u8BFB\u53D6\u4E2D\u65AD\u3002");
        }
        let result;
        try {
          result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u8FD4\u56DE\u4E86\u65E0\u6548\u6570\u636E\u3002");
        }
        if (!result || typeof result !== "object" || Array.isArray(result)) throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u54CD\u5E94\u4E0D\u662F\u5BF9\u8C61\u3002");
        for (const key of ["ret", "errcode"]) {
          if (result[key] !== void 0 && (typeof result[key] !== "number" || result[key] !== 0))
            throw error(result[key] === -14 ? "AUTH_EXPIRED" : "PROTOCOL_ERROR", "\u5FAE\u4FE1\u62D2\u7EDD\u8BF7\u6C42\uFF0C\u8BF7\u67E5\u770B\u8FDE\u63A5\u72B6\u6001\uFF0C\u5FC5\u8981\u65F6\u91CD\u65B0\u626B\u7801\u3002");
        }
        return result;
      }
      begin(signal) {
        return this.request("ilink/bot/get_bot_qrcode?bot_type=3", { body: { local_token_list: [] }, authenticated: false, signal, timeout: 15e3 });
      }
      async pollQr(qrCode, signal) {
        try {
          return await this.request(`ilink/bot/get_qrcode_status?${new URLSearchParams({ qrcode: qrCode })}`, { authenticated: false, signal });
        } catch (err) {
          if (err.code === "TIMEOUT") return { status: "wait" };
          throw err;
        }
      }
      baseInfo() {
        return { channel_version: VERSION, bot_agent: `CindyWechatCompanion/${VERSION}` };
      }
      lifecycle(action, signal) {
        return this.request(`ilink/bot/msg/notify${action}`, { body: { base_info: this.baseInfo() }, signal, timeout: 5e3 });
      }
      updates(cursor, signal) {
        return this.request("ilink/bot/getupdates", { body: { get_updates_buf: cursor, base_info: this.baseInfo() }, signal });
      }
      send({ peerId, contextToken, clientId, text }, signal) {
        return this.request("ilink/bot/sendmessage", { signal, body: { base_info: this.baseInfo(), msg: {
          from_user_id: "",
          to_user_id: peerId,
          client_id: clientId,
          message_type: 2,
          message_state: 2,
          item_list: [{ type: 1, text_item: { text } }],
          context_token: contextToken
        } } });
      }
      async cdn(url, init, signal) {
        const deadline = AbortSignal.timeout(2e4);
        try {
          const response = await this.fetch(tencentUrl(url), { ...init, redirect: "manual", signal: signal ? AbortSignal.any([signal, deadline]) : deadline });
          if (!response.ok) throw error("MEDIA_HTTP_ERROR", `\u5FAE\u4FE1\u56FE\u7247\u63A5\u53E3\u8FD4\u56DE HTTP ${response.status}\u3002`);
          return response;
        } catch (err) {
          if (err.code) throw err;
          throw error(signal?.aborted ? "CANCELLED" : "MEDIA_NETWORK_ERROR", "\u5FAE\u4FE1\u56FE\u7247\u4F20\u8F93\u4E2D\u65AD\uFF0C\u8BF7\u68C0\u67E5\u8FDE\u63A5\u3002");
        }
      }
      async downloadImage(item, signal) {
        const media = item.media;
        let url;
        if (typeof media?.full_url === "string" && media.full_url) url = tencentUrl(media.full_url);
        else {
          if (typeof media?.encrypt_query_param !== "string" || !media.encrypt_query_param || media.encrypt_query_param.length > 8192)
            throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u7F3A\u5C11\u4E0B\u8F7D\u4FE1\u606F\u3002");
          url = new URL("/c2c/download", CDN_ORIGIN);
          url.searchParams.set("encrypted_query_param", media.encrypt_query_param);
        }
        const response = await this.cdn(url, { method: "GET" }, signal);
        const bytes = decryptImage(await readBounded(response, MAX_IMAGE_BYTES + 16), item);
        return { base64: bytes.toString("base64"), name: `wechat-image.${imageExtension(bytes)}` };
      }
      async uploadImage(peerId, bytes, signal) {
        const prepared = prepareImage(bytes);
        const result = await this.request("ilink/bot/getuploadurl", { signal, timeout: 15e3, body: {
          filekey: prepared.fileKey,
          media_type: 1,
          to_user_id: peerId,
          rawsize: bytes.length,
          rawfilemd5: prepared.md5,
          filesize: prepared.ciphertext.length,
          no_need_thumb: true,
          aeskey: prepared.keyHex,
          base_info: this.baseInfo()
        } });
        let url;
        if (typeof result.upload_full_url === "string" && result.upload_full_url.trim()) url = tencentUrl(result.upload_full_url);
        else {
          if (typeof result.upload_param !== "string" || !result.upload_param || result.upload_param.length > 8192)
            throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u672A\u8FD4\u56DE\u56FE\u7247\u4E0A\u4F20\u5730\u5740\u3002");
          url = new URL("/c2c/upload", CDN_ORIGIN);
          url.searchParams.set("encrypted_query_param", result.upload_param);
          url.searchParams.set("filekey", prepared.fileKey);
        }
        const response = await this.cdn(url, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: prepared.ciphertext }, signal);
        const query = response.headers.get("x-encrypted-param");
        await response.body?.cancel();
        if (response.status !== 200 || !query || query.length > 8192) throw error("INVALID_IMAGE", "\u5FAE\u4FE1\u56FE\u7247\u4E0A\u4F20\u56DE\u6267\u4E0D\u5B8C\u6574\u3002");
        return { media: { encrypt_query_param: query, aes_key: Buffer.from(prepared.keyHex).toString("base64"), encrypt_type: 1 }, mid_size: prepared.ciphertext.length };
      }
      sendImage({ peerId, contextToken, clientId, image }, signal) {
        return this.request("ilink/bot/sendmessage", { signal, body: { base_info: this.baseInfo(), msg: {
          from_user_id: "",
          to_user_id: peerId,
          client_id: clientId,
          message_type: 2,
          message_state: 2,
          item_list: [{ type: 2, image_item: image }],
          context_token: contextToken
        } } });
      }
    };
    function decodeMessage(message) {
      if (!message || typeof message !== "object" || message.message_type != null && message.message_type !== 1) return null;
      const id = typeof message.client_id === "string" && message.client_id ? `client:${message.client_id}` : typeof message.message_id === "string" && message.message_id ? `message:${message.message_id}` : Number.isSafeInteger(message.message_id) ? `message:${message.message_id}` : Number.isSafeInteger(message.seq) ? `seq:${message.seq}` : "";
      if (!id || typeof message.from_user_id !== "string" || !message.from_user_id || typeof message.context_token !== "string" || !message.context_token) return null;
      const items = Array.isArray(message.item_list) ? message.item_list : [];
      if (items.length > 20) throw error("BAD_RESPONSE", "\u5355\u6761\u5FAE\u4FE1\u6D88\u606F\u5305\u542B\u8FC7\u591A\u5185\u5BB9\u3002");
      let unsupported = false, hasVoice = false, errorCode;
      const parts = [], images = [];
      for (const item of items) {
        if (item?.type === 1 && typeof item.text_item?.text === "string") parts.push(item.text_item.text);
        else if (item?.type === 2 && item.image_item?.media && (item.image_item.media.full_url || item.image_item.media.encrypt_query_param)) images.push(item.image_item);
        else if (item?.type === 3) hasVoice = true;
        else unsupported = true;
      }
      if (images.length > 4) {
        unsupported = true;
        errorCode = "TOO_MANY_IMAGES";
      }
      if (hasVoice) {
        unsupported = true;
        errorCode = "VOICE_UNSUPPORTED";
      }
      const text = parts.join("\n");
      return { id, text, images, hasVoice, unsupported, errorCode, peerId: message.from_user_id, contextToken: message.context_token };
    }
    module2.exports = { IlinkClient, decodeMessage, tencentUrl, error, AUTH_ORIGIN };
  }
});

// src/state.cjs
var require_state = __commonJS({
  "src/state.cjs"(exports2, module2) {
    var { randomBytes, createCipheriv, createDecipheriv } = require("node:crypto");
    var { error, tencentUrl } = require_ilink();
    var AAD = Buffer.from("wechat-companion:credentials:v1", "utf8");
    function decodeKey(secret) {
      if (typeof secret !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(secret)) throw error("VAULT_KEY_INVALID", "\u767B\u5F55\u4FDD\u9669\u5E93\u5BC6\u94A5\u7F3A\u5931\u6216\u635F\u574F\uFF0C\u8BF7\u68C0\u67E5\u63D2\u4EF6\u8BBE\u7F6E\u3002");
      const key = Buffer.from(secret, "base64");
      if (key.length !== 32) throw error("VAULT_KEY_INVALID", "\u767B\u5F55\u4FDD\u9669\u5E93\u5BC6\u94A5\u65E0\u6548\u3002");
      return key;
    }
    function sealState(records, secret) {
      const key = decodeKey(secret), iv = randomBytes(12);
      try {
        const cipher = createCipheriv("aes-256-gcm", key, iv);
        cipher.setAAD(AAD);
        const plaintext = Buffer.from(JSON.stringify({ version: 1, bots: records }));
        try {
          if (plaintext.length > 128 * 1024) throw error("PERSISTENCE_TOO_LARGE", "\u767B\u5F55\u8BB0\u5F55\u8D85\u8FC7\u5BBF\u4E3B\u5355\u6B21\u4F20\u8F93\u4E0A\u9650\uFF0C\u8BF7\u51CF\u5C11 Bot \u914D\u7F6E\u3002");
          const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
          return {
            version: 1,
            algorithm: "aes-256-gcm",
            iv: iv.toString("base64"),
            tag: cipher.getAuthTag().toString("base64"),
            ciphertext: ciphertext.toString("base64")
          };
        } finally {
          plaintext.fill(0);
        }
      } finally {
        key.fill(0);
      }
    }
    function openState(envelope, secret) {
      const key = decodeKey(secret);
      try {
        if (!envelope || envelope.version !== 1 || envelope.algorithm !== "aes-256-gcm" || !["iv", "tag", "ciphertext"].every((name) => typeof envelope[name] === "string") || envelope.ciphertext.length > 1024 * 1024)
          throw error("STATE_CORRUPT", "\u4FDD\u5B58\u7684\u767B\u5F55\u8BB0\u5F55\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u5728\u8BBE\u7F6E\u4E2D\u91CD\u65B0\u767B\u5F55\u3002");
        const iv = Buffer.from(envelope.iv, "base64"), tag = Buffer.from(envelope.tag, "base64");
        if (iv.length !== 12 || tag.length !== 16) throw error("STATE_CORRUPT", "\u4FDD\u5B58\u7684\u767B\u5F55\u8BB0\u5F55\u635F\u574F\u3002");
        const decipher = createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAAD(AAD);
        decipher.setAuthTag(tag);
        const plaintext = Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64")), decipher.final()]);
        let value;
        try {
          value = JSON.parse(plaintext.toString("utf8"));
        } finally {
          plaintext.fill(0);
        }
        if (!value || value.version !== 1 || !Array.isArray(value.bots) || value.bots.length > 32) throw error("STATE_CORRUPT", "\u4FDD\u5B58\u7684\u767B\u5F55\u8BB0\u5F55\u65E0\u6548\u3002");
        const ids = /* @__PURE__ */ new Set(), accountIds = /* @__PURE__ */ new Set();
        for (const row of value.bots) {
          if (!row || !/^[a-zA-Z0-9_-]{1,48}$/.test(row.id) || typeof row.companionId !== "string" || !row.credentials || !["token", "botId", "userId", "baseUrl"].every((name) => typeof row.credentials[name] === "string" && row.credentials[name].trim() && row.credentials[name].length <= 8192) || typeof row.cursor !== "string" || row.cursor.length > 32768 || !Array.isArray(row.seen) || row.seen.length > 512 || row.seen.some((id) => typeof id !== "string" || id.length > 512) || ids.has(row.id) || accountIds.has(row.credentials.botId))
            throw error("STATE_CORRUPT", "\u4FDD\u5B58\u7684\u767B\u5F55\u7ED1\u5B9A\u65E0\u6548\u3002");
          tencentUrl(row.credentials.baseUrl, true);
          ids.add(row.id);
          accountIds.add(row.credentials.botId);
          if (row.peers !== void 0 && (!Array.isArray(row.peers) || row.peers.length > 8 || new Set(row.peers.map((peer) => peer?.peerId)).size !== row.peers.length || row.peers.some((peer) => !peer || typeof peer.peerId !== "string" || !peer.peerId || peer.peerId.length > 512 || typeof peer.contextToken !== "string" || !peer.contextToken || peer.contextToken.length > 8192 || !Number.isSafeInteger(peer.receivedAt) || peer.receivedAt < 0)))
            throw error("STATE_CORRUPT", "\u4FDD\u5B58\u7684\u5FAE\u4FE1\u8054\u7CFB\u4EBA\u4E0A\u4E0B\u6587\u65E0\u6548\u3002");
        }
        return value.bots;
      } catch (err) {
        if (err.code === "VAULT_KEY_INVALID") throw err;
        throw error("STATE_CORRUPT", "\u4FDD\u5B58\u7684\u767B\u5F55\u8BB0\u5F55\u65E0\u6CD5\u89E3\u5BC6\uFF1B\u8BF7\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u91CD\u65B0\u767B\u5F55\u3002");
      } finally {
        key.fill(0);
      }
    }
    module2.exports = { sealState, openState };
  }
});

// src/worker.cjs
var require_worker = __commonJS({
  "src/worker.cjs"(exports2, module2) {
    var readline = require("node:readline");
    var { randomUUID, createHash } = require("node:crypto");
    var QRCode = require_lib();
    var { IlinkClient, decodeMessage, tencentUrl, error } = require_ilink();
    var { sealState, openState } = require_state();
    var { imageBytes, MAX_IMAGE_BYTES } = require_media();
    var MAX_PENDING_IMAGE_BYTES = 40 * 1024 * 1024;
    var IMAGE_CHUNK_CHARS = 192 * 1024;
    var VOICE_UNSUPPORTED_REPLY = "\u6682\u4E0D\u652F\u6301\u8BED\u97F3\uFF0C\u8BF7\u4F7F\u7528\u5FAE\u4FE1\u8BED\u97F3\u8F6C\u6587\u5B57\u540E\u53D1\u9001\u3002";
    var FAILURE_NOTICES = {
      FAILED_WITHOUT_REPLY: "\u62B1\u6B49\uFF0C\u672C\u6B21\u6A21\u578B\u5904\u7406\u5931\u8D25\uFF0C\u672A\u80FD\u56DE\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002",
      INTERRUPTED_WITHOUT_REPLY: "\u62B1\u6B49\uFF0C\u672C\u6B21\u6A21\u578B\u5904\u7406\u88AB\u4E2D\u65AD\uFF0C\u672A\u80FD\u56DE\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002",
      REQUEST_EXPIRED: "\u62B1\u6B49\uFF0C\u672C\u6B21\u5904\u7406\u8D85\u65F6\uFF0C\u672A\u80FD\u56DE\u590D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u53D1\u9001\u3002",
      ROUTE_UNAVAILABLE: "\u62B1\u6B49\uFF0C\u5F53\u524D\u6240\u9009\u6A21\u578B\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u6216\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u6A21\u578B\u8BBE\u7F6E\u3002",
      INVALID_PARAMS: "\u62B1\u6B49\uFF0C\u5F53\u524D\u6A21\u578B\u6216\u9879\u76EE\u8BBE\u7F6E\u672A\u5B8C\u6210\uFF0C\u6682\u65F6\u65E0\u6CD5\u56DE\u590D\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u8BBE\u7F6E\u3002",
      INVALID_REQUEST: "\u62B1\u6B49\uFF0C\u5F53\u524D\u6A21\u578B\u914D\u7F6E\u65E0\u6548\uFF0C\u6682\u65F6\u65E0\u6CD5\u56DE\u590D\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u8BBE\u7F6E\u3002",
      DISPATCH_RETRY_EXHAUSTED: "\u62B1\u6B49\uFF0C\u6D88\u606F\u591A\u6B21\u8F6C\u4EA4\u6A21\u578B\u5747\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u6216\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5 Cindy \u72B6\u6001\u3002",
      DISPATCH_DELIVERY_UNCERTAIN: "\u62B1\u6B49\uFF0C\u6D88\u606F\u8F6C\u4EA4\u72B6\u6001\u5F02\u5E38\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u6216\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5 Cindy \u72B6\u6001\u3002",
      DISPATCH_FAILED: "\u62B1\u6B49\uFF0C\u6D88\u606F\u8F6C\u4EA4\u6A21\u578B\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u6216\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5 Cindy \u72B6\u6001\u3002",
      CONFIRMATION_REQUIRED: "\u62B1\u6B49\uFF0CCindy \u9879\u76EE\u6743\u9650\u9700\u8981\u4E3B\u4EBA\u91CD\u65B0\u786E\u8BA4\uFF0C\u6682\u65F6\u65E0\u6CD5\u56DE\u590D\u3002",
      QUIET_PROJECT_UNAVAILABLE: "\u62B1\u6B49\uFF0CCindy \u9879\u76EE\u914D\u7F6E\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u8BBE\u7F6E\u3002",
      QUIET_UNAVAILABLE: "\u62B1\u6B49\uFF0C\u5F53\u524D Cindy \u540E\u53F0\u8FD0\u884C\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u8BBE\u7F6E\u3002",
      MEMORY_READ_FAILED: "\u62B1\u6B49\uFF0C\u8BFB\u53D6\u52A9\u624B\u8BB0\u5FC6\u5931\u8D25\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u63D2\u4EF6\u8BBE\u7F6E\u3002",
      SESSION_STORE_FAILED: "\u62B1\u6B49\uFF0C\u4FDD\u5B58\u4F1A\u8BDD\u72B6\u6001\u5931\u8D25\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u63D2\u4EF6\u8BBE\u7F6E\u3002",
      PERMISSION_DENIED: "\u62B1\u6B49\uFF0CCindy \u63D2\u4EF6\u6743\u9650\u53D7\u9650\uFF0C\u6682\u65F6\u65E0\u6CD5\u56DE\u590D\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u68C0\u67E5\u6388\u6743\u3002",
      UNSUPPORTED_CAPABILITY: "\u62B1\u6B49\uFF0C\u5F53\u524D Cindy \u7248\u672C\u6682\u4E0D\u652F\u6301\u6B64\u529F\u80FD\uFF0C\u8BF7\u63D0\u9192\u4E3B\u4EBA\u66F4\u65B0\u6216\u68C0\u67E5\u8BBE\u7F6E\u3002"
    };
    var pause = (ms, signal) => new Promise((resolve) => {
      if (signal?.aborted) return resolve();
      const done = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      signal?.addEventListener("abort", done, { once: true });
    });
    var BotManager = class {
      constructor({ notify = () => {
      }, clientFactory = (opts) => new IlinkClient(opts), encodeQr = (value) => QRCode.toBuffer(value, { width: 360, margin: 3 }), checkpoint = async () => {
      } } = {}) {
        this.bots = /* @__PURE__ */ new Map();
        this.requests = /* @__PURE__ */ new Map();
        this.notify = notify;
        this.pendingImageBytes = 0;
        this.clientFactory = clientFactory;
        this.encodeQr = encodeQr;
        this.checkpoint = checkpoint;
        this.storageStatus = "not-saved";
        this.initialized = false;
        this.instanceId = randomUUID();
      }
      configure(bots) {
        if (!Array.isArray(bots) || bots.length > 32) throw error("INVALID_CONFIG", "Bot \u914D\u7F6E\u4E0D\u6B63\u786E\u3002");
        const ids = new Set(bots.map((bot) => bot.id));
        for (const [id, state] of this.bots) if (!ids.has(id)) {
          this.stop(state);
          this.bots.delete(id);
        }
        for (const config of bots) {
          let state = this.bots.get(config.id);
          if (!state) {
            state = {
              config: { ...config },
              generation: 1,
              status: "disconnected",
              seen: /* @__PURE__ */ new Set(),
              stats: { received: 0, delivered: 0, rejected: 0 },
              cursor: "",
              peers: /* @__PURE__ */ new Map()
            };
            this.bots.set(config.id, state);
          } else if (state.config.companionId !== config.companionId || state.config.enabled !== config.enabled) {
            this.stop(state);
            if (state.config.companionId !== config.companionId) state.peers.clear();
          }
          state.config = { ...config };
          if (this.mayStart(state)) this.start(state);
          else if (!config.enabled && state.client) state.status = "paused";
        }
        return this.status();
      }
      bot(id) {
        const state = this.bots.get(id);
        if (!state) throw error("BOT_NOT_FOUND", "\u8BF7\u5148\u6DFB\u52A0\u8FD9\u7EC4 Bot\u3002");
        return state;
      }
      mayStart(state) {
        return state.config.enabled && state.client && !state.loop && !["disconnecting", "saving_login", "storage_error"].includes(state.status);
      }
      stop(state) {
        state.generation++;
        state.abort?.abort();
        state.loop = null;
        state.authAbort?.abort();
        state.auth = void 0;
        state.authPoll = void 0;
        state.status = state.client ? "paused" : "disconnected";
        for (const [id, entry] of this.requests) if (entry.botConfigId === state.config.id) {
          this.releaseImages(entry);
          this.clearStaged(entry);
          this.requests.delete(id);
        }
      }
      disconnect(id) {
        const state = this.bot(id);
        if (state.client?.lifecycle) void state.client.lifecycle("stop", new AbortController().signal).catch(() => {
        });
        this.stop(state);
        state.client = void 0;
        state.credentials = void 0;
        state.cursor = "";
        state.seen.clear();
        state.peers.clear();
        state.status = "disconnected";
        return this.publicState(state);
      }
      prepareDisconnect(id) {
        const state = this.bot(id);
        this.stop(state);
        state.status = "disconnecting";
        return this.publicState(state);
      }
      rollbackDisconnect(id) {
        const state = this.bot(id);
        state.status = state.client ? "paused" : "disconnected";
        if (this.mayStart(state)) this.start(state);
        return this.publicState(state);
      }
      cancelAuth(id) {
        const state = this.bot(id);
        state.authAbort?.abort();
        state.auth = void 0;
        state.authPoll = void 0;
        return this.publicState(state);
      }
      publicState(state) {
        return {
          id: state.config.id,
          status: state.status,
          connected: !!state.client,
          generation: state.generation,
          instanceId: this.instanceId,
          stats: { ...state.stats },
          lastErrorCode: state.lastErrorCode ?? null,
          ilinkBotId: state.credentials?.botId ?? null,
          peers: [...state.peers.values()].map(({ peerId, receivedAt }) => ({ peerId, receivedAt })),
          defaultPeerId: [...state.peers.keys()].at(-1) ?? null
        };
      }
      status() {
        return { instanceId: this.instanceId, bots: [...this.bots.values()].map((state) => this.publicState(state)), credentialStorage: this.storageStatus };
      }
      seal(secret) {
        if (!this.initialized) throw error("STATE_NOT_READY", "\u767B\u5F55\u8BB0\u5F55\u5C1A\u672A\u6062\u590D\uFF0C\u4E0D\u80FD\u8986\u76D6\u5DF2\u4FDD\u5B58\u7684\u72B6\u6001\u3002");
        const records = [...this.bots.values()].filter((state) => state.credentials && state.status !== "disconnecting").map((state) => ({
          id: state.config.id,
          companionId: state.config.companionId,
          credentials: state.credentials,
          cursor: state.cursor,
          seen: [...state.seen].slice(-64),
          peers: [...state.peers.values()]
        }));
        return { hasCredentials: !!records.length, envelope: records.length ? sealState(records, secret) : null };
      }
      load(envelope, secret) {
        const records = openState(envelope, secret);
        for (const record of records) {
          const state = this.bots.get(record.id);
          if (!state || state.config.companionId !== record.companionId) continue;
          this.stop(state);
          state.credentials = record.credentials;
          state.cursor = record.cursor;
          state.seen = new Set(record.seen);
          state.peers = new Map((record.peers ?? []).map((peer) => [peer.peerId, peer]));
          state.client = this.clientFactory({ token: record.credentials.token, baseUrl: record.credentials.baseUrl });
          state.status = "paused";
          if (state.config.enabled) this.start(state);
        }
        this.initialized = true;
        this.storageStatus = "sealed";
        return this.status();
      }
      initializeEmpty() {
        this.initialized = true;
        return this.status();
      }
      saved() {
        this.storageStatus = "sealed";
        for (const state of this.bots.values()) if (state.client && state.status === "storage_error") {
          state.status = "paused";
          if (state.config.enabled && !state.loop) this.start(state);
        }
        return { saved: true };
      }
      async beginAuth(id) {
        const state = this.bot(id);
        this.cancelAuth(id);
        const controller = new AbortController();
        state.authAbort = controller;
        const client = this.clientFactory({});
        const result = await client.begin(controller.signal);
        if (controller.signal.aborted || this.bots.get(id) !== state) throw error("CANCELLED", "\u767B\u5F55\u5DF2\u7ECF\u53D6\u6D88\u3002");
        if (typeof result.qrcode !== "string" || !result.qrcode) throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u6CA1\u6709\u8FD4\u56DE\u767B\u5F55\u4E8C\u7EF4\u7801\u3002");
        const qrUrl = tencentUrl(result.qrcode_img_content).toString();
        const png = await this.encodeQr(qrUrl);
        if (controller.signal.aborted) throw error("CANCELLED", "\u767B\u5F55\u5DF2\u7ECF\u53D6\u6D88\u3002");
        state.auth = { client, qrCode: result.qrcode, createdAt: Date.now(), status: "waiting_scan" };
        return { id, status: "waiting_scan", qrPngBase64: png.toString("base64"), expiresAt: state.auth.createdAt + 5 * 6e4 };
      }
      async checkAuth(id) {
        const state = this.bot(id);
        if (!state.auth) return this.publicState(state);
        if (Date.now() - state.auth.createdAt > 5 * 6e4) {
          state.auth = void 0;
          state.status = "qr_expired";
          return this.publicState(state);
        }
        if (state.authPoll) return state.authPoll;
        const auth = state.auth, controller = state.authAbort;
        state.authPoll = (async () => {
          const result = await auth.client.pollQr(auth.qrCode, controller.signal);
          if (controller.signal.aborted || state.auth !== auth) throw error("CANCELLED", "\u767B\u5F55\u5DF2\u7ECF\u53D6\u6D88\u3002");
          if (result.status === "confirmed") {
            for (const key of ["bot_token", "ilink_bot_id", "ilink_user_id", "baseurl"])
              if (typeof result[key] !== "string" || !result[key].trim()) throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u767B\u5F55\u4FE1\u606F\u4E0D\u5B8C\u6574\u3002");
            tencentUrl(result.baseurl, true);
            for (const other of this.bots.values()) if (other !== state && other.credentials?.botId === result.ilink_bot_id)
              throw error("DUPLICATE_BOT_ACCOUNT", "\u8FD9\u4E2A\u5FAE\u4FE1 Bot \u5DF2\u7ECF\u767B\u5F55\u5230\u53E6\u4E00\u7EC4\u914D\u7F6E\uFF0C\u8BF7\u4F7F\u7528\u4E0D\u540C\u7684 Bot\u3002");
            const sameAccount = state.credentials?.botId === result.ilink_bot_id;
            this.stop(state);
            if (!sameAccount) {
              state.cursor = "";
              state.seen.clear();
              state.peers.clear();
            }
            state.credentials = { token: result.bot_token, botId: result.ilink_bot_id, userId: result.ilink_user_id, baseUrl: result.baseurl };
            state.client = this.clientFactory({ token: result.bot_token, baseUrl: result.baseurl });
            state.auth = void 0;
            state.status = "saving_login";
            this.storageStatus = "not-saved";
            this.notify("wechat/connection-reset", { botConfigId: id, generation: state.generation, instanceId: this.instanceId });
            try {
              await this.checkpoint();
              this.storageStatus = "sealed";
            } catch {
              state.status = "storage_error";
              throw error("PERSISTENCE_FAILED", "\u5FAE\u4FE1\u767B\u5F55\u5DF2\u786E\u8BA4\u4F46\u4FDD\u5B58\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u63D2\u4EF6\u5B58\u50A8\u6743\u9650\u540E\u5237\u65B0\u72B6\u6001\u3002");
            }
            state.status = state.config.enabled ? "connected" : "paused";
            if (state.config.enabled) this.start(state);
          } else if (result.status === "scaned_but_redirect") {
            if (typeof result.redirect_host !== "string") throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u767B\u5F55\u91CD\u5B9A\u5411\u65E0\u6548\u3002");
            auth.client = this.clientFactory({ baseUrl: tencentUrl(`https://${result.redirect_host}`, true).origin });
            auth.status = "scanned";
          } else if (result.status === "wait" || result.status === "scaned") auth.status = result.status === "wait" ? "waiting_scan" : "scanned";
          else if (result.status === "expired") {
            state.auth = void 0;
            state.status = "qr_expired";
          } else if (result.status === "binded_redirect") {
            state.auth = void 0;
            state.status = "login_requires_action";
            throw error("AUTH_ALREADY_BOUND", "\u8FD9\u4E2A Bot \u5DF2\u7ED1\u5B9A\u5728\u5176\u4ED6\u8FDE\u63A5\uFF08\u53EF\u80FD\u662F Cindy \u5185\u7F6E\u5FAE\u4FE1\uFF09\uFF0C\u8BF7\u5148\u89E3\u7ED1\u6216\u6362\u4E00\u4E2A Bot\u3002");
          } else if (result.status === "need_verifycode" || result.status === "verify_code_blocked") {
            state.auth = void 0;
            state.status = "login_requires_action";
            throw error("LOGIN_REQUIRES_ACTION", "\u5FAE\u4FE1\u8981\u6C42\u989D\u5916\u9A8C\u8BC1\uFF1B\u9AA8\u67B6\u7248\u6682\u4E0D\u652F\u6301\uFF0C\u8BF7\u5B8C\u6210\u5FAE\u4FE1\u4FA7\u9A8C\u8BC1\u540E\u91CD\u65B0\u626B\u7801\u3002");
          } else throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u8FD4\u56DE\u4E86\u672A\u77E5\u7684\u767B\u5F55\u72B6\u6001\u3002");
          return { ...this.publicState(state), ...state.auth ? { status: auth.status } : {} };
        })();
        const pending = state.authPoll;
        try {
          return await pending;
        } finally {
          if (state.authPoll === pending) state.authPoll = void 0;
        }
      }
      start(state) {
        const controller = new AbortController(), generation = state.generation;
        state.abort = controller;
        state.status = "connected";
        state.loop = this.pollLoop(state, generation, controller.signal).catch((err) => {
          if (state.generation === generation && !controller.signal.aborted) {
            state.status = "error";
            state.lastErrorCode = err.code ?? "CONNECTION_ERROR";
          }
        }).finally(() => {
          if (state.abort === controller) state.loop = null;
        });
      }
      async pollLoop(state, generation, signal) {
        let failures = 0;
        try {
          await state.client.lifecycle("start", signal);
        } catch (err) {
          if (signal.aborted) return;
          state.lastErrorCode = err.code ?? "NETWORK_ERROR";
        }
        while (!signal.aborted && state.generation === generation) {
          try {
            const result = await state.client.updates(state.cursor, signal);
            if (signal.aborted || state.generation !== generation) return;
            if (result.msgs !== void 0 && (!Array.isArray(result.msgs) || result.msgs.length > 100)) throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u6D88\u606F\u5217\u8868\u65E0\u6548\u6216\u8FC7\u5927\u3002");
            if (result.msgs?.length || failures) state.lastErrorCode = null;
            const previousCursor = state.cursor, previousPeerRevision = state.peerRevision, batch = [];
            for (const raw of result.msgs ?? []) {
              const event = this.ingest(state, generation, raw, false);
              if (event) batch.push(event);
            }
            if (typeof result.get_updates_buf === "string") state.cursor = result.get_updates_buf;
            if (batch.length || state.cursor !== previousCursor || state.peerRevision !== previousPeerRevision) {
              try {
                await this.checkpoint();
              } catch {
                state.status = "storage_error";
                state.lastErrorCode = "PERSISTENCE_FAILED";
                return;
              }
            }
            if (signal.aborted || state.generation !== generation) return;
            for (const event of batch) {
              if (event.voiceNotice) {
                await this.sendVoiceNotice(event, signal);
                continue;
              }
              try {
                const prepared = await this.prepareInbound(event, signal);
                if (signal.aborted || state.generation !== generation) return;
                this.notifyInbound(prepared);
              } catch (err) {
                if (signal.aborted || state.generation !== generation) return;
                this.reject(event.requestId, err.code ?? "IMAGE_DOWNLOAD_FAILED");
              }
            }
            failures = 0;
            state.status = "connected";
            await pause(200, signal);
          } catch (err) {
            if (signal.aborted) return;
            state.lastErrorCode = err.code ?? "NETWORK_ERROR";
            if (err.code === "AUTH_EXPIRED") {
              this.stop(state);
              state.credentials = void 0;
              state.client = void 0;
              state.cursor = "";
              state.seen.clear();
              state.peers.clear();
              state.status = "needs_login";
              this.notify("wechat/connection-reset", { botConfigId: state.config.id, generation: state.generation, instanceId: this.instanceId });
              try {
                await this.checkpoint();
              } catch {
                state.lastErrorCode = "PERSISTENCE_FAILED";
              }
              return;
            }
            state.status = "reconnecting";
            failures++;
            await pause(Math.min(3e4, 1e3 * 2 ** Math.min(failures, 5)), signal);
          }
        }
      }
      ingest(state, generation, raw, emit = true) {
        const message = decodeMessage(raw);
        if (!message || state.seen.has(message.id)) return;
        if (state.generation !== generation || !state.config.enabled) return;
        if (message.peerId.length > 512 || message.contextToken.length > 8192) throw error("BAD_RESPONSE", "\u5FAE\u4FE1\u8054\u7CFB\u4EBA\u4E0A\u4E0B\u6587\u65E0\u6548\u6216\u8FC7\u5927\u3002");
        state.peers.delete(message.peerId);
        state.peers.set(message.peerId, { peerId: message.peerId, contextToken: message.contextToken, receivedAt: Date.now() });
        state.peerRevision = (state.peerRevision ?? 0) + 1;
        if (state.peers.size > 8) state.peers.delete(state.peers.keys().next().value);
        for (const [id, entry2] of this.requests) if (Date.now() - entry2.createdAt > 30 * 6e4) {
          this.releaseImages(entry2);
          this.clearStaged(entry2);
          this.requests.delete(id);
        }
        const requestId = randomUUID();
        const entry = { ...message, requestId, botConfigId: state.config.id, generation, state: "pending", createdAt: Date.now() };
        const count = [...this.requests.values()].filter((item) => item.botConfigId === state.config.id && item.state === "pending").length;
        if (count >= 32 || this.requests.size >= 256) {
          state.lastErrorCode = "INBOX_FULL";
          return;
        }
        state.seen.add(message.id);
        if (state.seen.size > 512) state.seen.delete(state.seen.values().next().value);
        this.requests.set(requestId, entry);
        state.stats.received++;
        if (message.unsupported || !message.text.trim() && !message.images.length || message.text.length > 16e3) {
          state.stats.rejected++;
          entry.state = "rejected";
          state.lastErrorCode = message.errorCode ?? "UNSUPPORTED_MESSAGE";
          this.releaseImages(entry);
          if (!message.hasVoice) return;
          const event2 = { requestId, botConfigId: state.config.id, generation, voiceNotice: true };
          if (emit) void this.sendVoiceNotice(event2, state.abort?.signal);
          return event2;
        }
        const event = { requestId, botConfigId: state.config.id, generation, instanceId: this.instanceId, peerId: message.peerId, text: message.text.trim() ? message.text : "\u8BF7\u67E5\u770B\u5FAE\u4FE1\u7528\u6237\u53D1\u9001\u7684\u56FE\u7247\u3002" };
        if (emit && !message.images.length) this.notify("wechat/inbound", event);
        else if (emit) void this.prepareInbound(event, state.abort?.signal).then((prepared) => this.notifyInbound(prepared), (err) => this.reject(requestId, err.code ?? "IMAGE_DOWNLOAD_FAILED"));
        return event;
      }
      async sendVoiceNotice({ requestId, botConfigId, generation }, signal) {
        const entry = this.requests.get(requestId), state = this.bots.get(botConfigId);
        const current = () => this.requests.get(requestId) === entry && state?.config.enabled && state.client && state.generation === generation && entry?.generation === generation && !signal?.aborted;
        if (!entry?.hasVoice || entry.state !== "rejected" || entry.noticeAttempted || !current()) return;
        entry.noticeAttempted = true;
        try {
          await state.client.send({ peerId: entry.peerId, contextToken: entry.contextToken, clientId: randomUUID(), text: VOICE_UNSUPPORTED_REPLY }, signal);
          if (current()) state.stats.delivered++;
        } catch {
          if (current()) state.lastErrorCode = "DELIVERY_UNCERTAIN";
        }
      }
      releaseImages(entry) {
        this.pendingImageBytes -= entry.mediaBytes ?? 0;
        entry.mediaBytes = 0;
        entry.images = [];
      }
      notifyInbound(event) {
        const { attachments, ...metadata } = event;
        for (let index = 0; index < (attachments?.length ?? 0); index++) {
          const data = attachments[index].base64;
          for (let offset = 0, seq = 0; offset < data.length; offset += IMAGE_CHUNK_CHARS, seq++)
            this.notify("wechat/image-chunk", {
              requestId: event.requestId,
              botConfigId: event.botConfigId,
              generation: event.generation,
              instanceId: this.instanceId,
              index,
              seq,
              base64: data.slice(offset, offset + IMAGE_CHUNK_CHARS)
            });
        }
        this.notify("wechat/inbound", { ...metadata, ...attachments?.length ? { imageParts: attachments.map((item) => ({ name: item.name, chars: item.base64.length, chunks: Math.ceil(item.base64.length / IMAGE_CHUNK_CHARS) })) } : {} });
      }
      stagedEntry({ requestId, generation }) {
        const entry = this.requests.get(requestId), state = entry && this.bots.get(entry.botConfigId);
        if (!entry || Date.now() - entry.createdAt > 30 * 6e4) throw error("REQUEST_EXPIRED", "\u56FE\u7247\u56DE\u4F20\u8BF7\u6C42\u5DF2\u8FC7\u671F\u3002");
        if (!state?.client || !state.config.enabled || state.generation !== generation || entry.generation !== generation) throw error("BINDING_CHANGED", "\u56FE\u7247\u56DE\u4F20\u7ED1\u5B9A\u5DF2\u6539\u53D8\u3002");
        if (entry.state !== "pending") throw error("REQUEST_REJECTED", "\u56FE\u7247\u56DE\u4F20\u8BF7\u6C42\u5DF2\u7ED3\u675F\u3002");
        return entry;
      }
      clearStaged(entry) {
        this.pendingImageBytes -= entry.stagedBytes ?? 0;
        entry.stagedBytes = 0;
        entry.stagedImages = void 0;
        entry.stagedLengths = void 0;
      }
      stageBegin(args) {
        const entry = this.stagedEntry(args), lengths = args.lengths;
        if (!Array.isArray(lengths) || !lengths.length || lengths.length > 4 || lengths.some((length) => !Number.isInteger(length) || length < 4 || length % 4 || length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4))
          throw error("INVALID_IMAGE", "\u56FE\u7247\u5206\u5757\u957F\u5EA6\u65E0\u6548\u3002");
        this.clearStaged(entry);
        this.releaseImages(entry);
        if (this.pendingImageBytes + lengths.length * MAX_IMAGE_BYTES > MAX_PENDING_IMAGE_BYTES) throw error("MEDIA_INBOX_FULL", "\u7B49\u5F85\u4F20\u8F93\u7684\u56FE\u7247\u8FC7\u591A\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u53D1\u9001\u8BF7\u6C42\u3002");
        entry.stagedBytes = lengths.length * MAX_IMAGE_BYTES;
        this.pendingImageBytes += entry.stagedBytes;
        entry.stagedLengths = lengths;
        entry.stagedImages = lengths.map(() => []);
        return { ready: true };
      }
      stageChunk(args) {
        const entry = this.stagedEntry(args), chunks = entry.stagedImages?.[args.index];
        if (!Number.isInteger(args.index) || !chunks || !Number.isInteger(args.seq) || args.seq !== chunks.length || typeof args.base64 !== "string" || !args.base64 || args.base64.length > IMAGE_CHUNK_CHARS || args.base64.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(args.base64) || chunks.length && chunks.at(-1).includes("=") || chunks.length * IMAGE_CHUNK_CHARS + args.base64.length > entry.stagedLengths[args.index])
          throw error("INVALID_IMAGE", "\u56FE\u7247\u5206\u5757\u987A\u5E8F\u6216\u5185\u5BB9\u65E0\u6548\u3002");
        chunks.push(args.base64);
        return { accepted: true };
      }
      async prepareInbound(event, signal) {
        const entry = this.requests.get(event.requestId), state = this.bots.get(event.botConfigId);
        const current = () => entry && entry.state === "pending" && this.requests.get(event.requestId) === entry && state?.config.enabled && state.generation === event.generation && !signal?.aborted;
        if (!current()) throw error("BINDING_CHANGED", "\u7ED1\u5B9A\u5DF2\u6539\u53D8\uFF0C\u4E0D\u80FD\u8F6C\u4EA4\u65E7\u56FE\u7247\u3002");
        const attachments = [];
        for (const item of entry.images) {
          if (this.pendingImageBytes + MAX_IMAGE_BYTES > MAX_PENDING_IMAGE_BYTES) throw error("MEDIA_INBOX_FULL", "\u7B49\u5F85\u5904\u7406\u7684\u5FAE\u4FE1\u56FE\u7247\u8FC7\u591A\uFF0C\u8BF7\u7A0D\u540E\u91CD\u65B0\u53D1\u9001\u3002");
          this.pendingImageBytes += MAX_IMAGE_BYTES;
          entry.mediaBytes = (entry.mediaBytes ?? 0) + MAX_IMAGE_BYTES;
          const attachment = await state.client.downloadImage(item, signal);
          if (!current()) throw error("BINDING_CHANGED", "\u7ED1\u5B9A\u5DF2\u6539\u53D8\uFF0C\u4E0D\u80FD\u8F6C\u4EA4\u65E7\u56FE\u7247\u3002");
          attachments.push(attachment);
        }
        return { ...event, ...attachments.length ? { attachments } : {} };
      }
      async sendFailureNotice(entry, state, text) {
        if (!text || !entry || entry.noticeAttempted || !state?.config.enabled || !state.client || state.generation !== entry.generation || state.abort?.signal.aborted) return;
        entry.noticeAttempted = true;
        const signal = state.abort?.signal ? AbortSignal.any([state.abort.signal, AbortSignal.timeout(15e3)]) : AbortSignal.timeout(15e3);
        try {
          await state.client.send({ peerId: entry.peerId, contextToken: entry.contextToken, clientId: randomUUID(), text }, signal);
        } catch {
        }
      }
      reject(requestId, code) {
        const entry = this.requests.get(requestId);
        if (!entry) return { rejected: false };
        if (entry.state === "rejected") return { rejected: false };
        const wasPending = entry.state === "pending";
        this.releaseImages(entry);
        this.clearStaged(entry);
        if (code === "REQUEST_SUPERSEDED") {
          entry.state = "superseded";
          return { superseded: true };
        }
        entry.state = "rejected";
        const state = this.bots.get(entry.botConfigId);
        const normalized = /^[A-Z_]+$/.test(code ?? "") ? code : "DISPATCH_FAILED";
        if (state) {
          state.stats.rejected++;
          state.lastErrorCode = normalized;
        }
        if (wasPending && state && Object.hasOwn(FAILURE_NOTICES, normalized))
          void this.sendFailureNotice(entry, state, FAILURE_NOTICES[normalized]);
        return { rejected: true };
      }
      async reply({ requestId, generation, text = "", images = [], useStagedImages = false }) {
        const entry = this.requests.get(requestId);
        if (!entry || Date.now() - entry.createdAt > 30 * 6e4) throw error("REQUEST_EXPIRED", "\u56DE\u4F20\u8BF7\u6C42\u4E0D\u5B58\u5728\u6216\u8FC7\u671F\u3002");
        const state = this.bot(entry.botConfigId);
        if (!state.config.enabled || !state.client || state.generation !== entry.generation || generation !== entry.generation)
          throw error("BINDING_CHANGED", "Bot \u5DF2\u505C\u7528\u3001\u91CD\u8FDE\u6216\u66F4\u6362\u7ED1\u5B9A\u3002");
        if (useStagedImages) {
          if (entry.replyKey !== void 0 && entry.replyHadStaged) {
            if (entry.replyText !== text) throw error("REPLY_CONFLICT", "\u4E0D\u80FD\u4E3A\u540C\u4E00\u6D88\u606F\u53D1\u9001\u4E0D\u540C\u56DE\u590D\u3002");
            this.clearStaged(entry);
            return entry.replyPromise;
          }
          if (!entry.stagedImages || entry.stagedImages.some((chunks2, index) => chunks2.join("").length !== entry.stagedLengths[index]))
            throw error("INVALID_IMAGE", "\u56FE\u7247\u5206\u5757\u5C1A\u672A\u5B8C\u6574\u4EA4\u63A5\u3002");
          images = entry.stagedImages.map((chunks2) => chunks2.join(""));
        }
        if (typeof text !== "string" || text.length > 8e3 || !Array.isArray(images) || images.length > 4 || !text.trim() && !images.length)
          throw error("INVALID_REPLY", "\u56DE\u590D\u987B\u5305\u542B\u6587\u5B57\u6216 1\u20134 \u5F20\u56FE\u7247\uFF0C\u6587\u5B57\u6700\u591A 8000 \u5B57\u7B26\u3002");
        const buffers = images.map(imageBytes);
        const replyKey = JSON.stringify([text, buffers.map((bytes) => createHash("sha256").update(bytes).digest("hex"))]);
        if (entry.replyKey !== void 0) {
          if (entry.replyKey !== replyKey) throw error("REPLY_CONFLICT", "\u4E0D\u80FD\u4E3A\u540C\u4E00\u6D88\u606F\u53D1\u9001\u4E0D\u540C\u56DE\u590D\u3002");
          return entry.replyPromise;
        }
        if (entry.state !== "pending") throw error("REQUEST_REJECTED", "\u8FD9\u6761\u5FAE\u4FE1\u6D88\u606F\u672A\u88AB\u53D7\u7406\u3002");
        entry.replyKey = replyKey;
        entry.replyText = text;
        entry.replyHadStaged = useStagedImages;
        entry.state = "sending";
        const chunks = [];
        let chunk = "";
        for (const char of text) {
          if (chunk.length + char.length > 3500) {
            chunks.push(chunk);
            chunk = "";
          }
          chunk += char;
        }
        if (chunk) chunks.push(chunk);
        entry.replyPromise = (async () => {
          let sendAttempted = false;
          const signal = state.abort?.signal ? AbortSignal.any([state.abort.signal, AbortSignal.timeout(21e4)]) : AbortSignal.timeout(21e4);
          const assertCurrent = () => {
            if (state.generation !== generation || !state.config.enabled || signal.aborted) throw error("BINDING_CHANGED", "\u53D1\u9001\u671F\u95F4\u7ED1\u5B9A\u6539\u53D8\u6216\u8BF7\u6C42\u53D6\u6D88\u3002");
          };
          try {
            const uploaded = [];
            for (const bytes of buffers) {
              assertCurrent();
              this.notify("wechat/reply-progress", { requestId, instanceId: this.instanceId });
              uploaded.push(await state.client.uploadImage(entry.peerId, bytes, signal));
            }
            for (const chunk2 of chunks) {
              assertCurrent();
              sendAttempted = true;
              if (buffers.length) this.notify("wechat/reply-progress", { requestId, instanceId: this.instanceId });
              await state.client.send({ peerId: entry.peerId, contextToken: entry.contextToken, clientId: randomUUID(), text: chunk2 }, signal);
            }
            for (const image of uploaded) {
              assertCurrent();
              sendAttempted = true;
              this.notify("wechat/reply-progress", { requestId, instanceId: this.instanceId });
              await state.client.sendImage({ peerId: entry.peerId, contextToken: entry.contextToken, clientId: randomUUID(), image }, signal);
            }
            entry.state = "sent";
            state.stats.delivered++;
            return { delivered: true, requestId, botConfigId: entry.botConfigId, peerId: entry.peerId, chunks: chunks.length, images: uploaded.length };
          } catch (err) {
            if (!sendAttempted) {
              entry.state = "rejected";
              state.lastErrorCode = err.code ?? "IMAGE_UPLOAD_FAILED";
              throw error("IMAGE_UPLOAD_FAILED", "\u56FE\u7247\u51C6\u5907\u6216\u4E0A\u4F20\u5931\u8D25\uFF0C\u5C1A\u672A\u53D1\u9001\u56DE\u590D\uFF0C\u8BF7\u8BA9\u5FAE\u4FE1\u7528\u6237\u91CD\u65B0\u53D1\u9001\u8BF7\u6C42\u3002");
            }
            entry.state = "uncertain";
            state.lastErrorCode = "DELIVERY_UNCERTAIN";
            throw error("DELIVERY_UNCERTAIN", "\u5FAE\u4FE1\u53D1\u9001\u7ED3\u679C\u4E0D\u786E\u5B9A\uFF1B\u8BF7\u5728\u5FAE\u4FE1\u68C0\u67E5\uFF0C\u4E0D\u80FD\u81EA\u52A8\u91CD\u53D1\u3002");
          } finally {
            this.releaseImages(entry);
            this.clearStaged(entry);
          }
        })();
        return entry.replyPromise;
      }
      prepareSend({ id, companionId, sendId, peerId }) {
        const state = this.bot(id);
        if (!state.config.enabled || state.config.companionId !== companionId || !state.client || !["connected", "reconnecting"].includes(state.status) || state.abort?.signal.aborted)
          throw error("BOT_NOT_AVAILABLE", "Bot \u672A\u542F\u7528\u6216\u8FDE\u63A5\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5148\u6062\u590D\u804A\u5929\u5E76\u68C0\u67E5\u767B\u5F55\u72B6\u6001\u3002");
        if (typeof sendId !== "string" || !/^[a-f0-9-]{36}$/.test(sendId) || peerId !== void 0 && (typeof peerId !== "string" || !peerId || peerId.length > 512))
          throw error("INVALID_REPLY", "\u53D1\u9001\u6807\u8BC6\u6216\u8054\u7CFB\u4EBA\u65E0\u6548\u3002");
        const requestId = `out-${sendId}`, previous = this.requests.get(requestId);
        if (previous) {
          if (previous.botConfigId !== id || previous.generation !== state.generation || previous.selectedPeerId !== peerId)
            throw error("REPLY_CONFLICT", "\u540C\u4E00\u53D1\u9001\u8C03\u7528\u4E0D\u80FD\u6539\u53D8\u76EE\u6807\u3002");
          return { requestId, generation: previous.generation };
        }
        const peer = state.peers.get(peerId ?? [...state.peers.keys()].at(-1));
        if (!peer) throw error("WECHAT_PEER_NOT_KNOWN", "\u6CA1\u6709\u8BE5\u5FAE\u4FE1\u8054\u7CFB\u4EBA\u7684\u53D1\u9001\u4E0A\u4E0B\u6587\uFF0C\u8BF7\u5148\u8BA9\u5BF9\u65B9\u7ED9\u8FD9\u4E2A Bot \u53D1\u4E00\u6761\u6D88\u606F\u3002");
        for (const [key, old] of this.requests) if (Date.now() - old.createdAt > 30 * 6e4 && old.state !== "sending") {
          this.releaseImages(old);
          this.clearStaged(old);
          this.requests.delete(key);
        }
        if (this.requests.size >= 256) throw error("INBOX_FULL", "\u7B49\u5F85\u5904\u7406\u7684\u6D88\u606F\u8FC7\u591A\uFF0C\u8BF7\u7A0D\u540E\u53D1\u9001\u3002");
        this.requests.set(requestId, {
          ...peer,
          requestId,
          botConfigId: id,
          generation: state.generation,
          selectedPeerId: peerId,
          state: "pending",
          createdAt: Date.now(),
          images: []
        });
        return { requestId, generation: state.generation };
      }
      close() {
        for (const id of this.bots.keys()) this.disconnect(id);
        this.bots.clear();
        this.requests.clear();
      }
    };
    function serve() {
      const write = (message) => process.stdout.write(JSON.stringify(message) + "\n");
      const checkpoints = /* @__PURE__ */ new Map();
      const notify = (method, params) => write({ jsonrpc: "2.0", method, params: { ...params, instanceId: manager.instanceId } });
      const manager = new BotManager({ notify, checkpoint: () => new Promise((resolve, reject) => {
        const checkpointId = randomUUID();
        const timer = setTimeout(() => {
          checkpoints.delete(checkpointId);
          reject(error("PERSISTENCE_FAILED", "\u4FDD\u5B58\u767B\u5F55\u72B6\u6001\u8D85\u65F6\u3002"));
        }, 3e4);
        checkpoints.set(checkpointId, { resolve, reject, timer });
        notify("wechat/state-changed", { checkpointId });
      }) });
      readline.createInterface({ input: process.stdin }).on("line", async (line) => {
        let request;
        try {
          request = JSON.parse(line);
        } catch {
          write({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "\u8BF7\u6C42\u683C\u5F0F\u65E0\u6548\u3002" } });
          return;
        }
        if (request.id === void 0) return;
        try {
          const args = request.params ?? {};
          let result;
          switch (request.method) {
            case "configure":
              result = manager.configure(args.bots);
              break;
            case "status":
              result = manager.status();
              break;
            case "state/seal":
              result = manager.seal(request.cindy?.secrets?.wechat_vault_key);
              break;
            case "state/load":
              result = manager.load(args.envelope, request.cindy?.secrets?.wechat_vault_key);
              break;
            case "state/initialize":
              result = manager.initializeEmpty();
              break;
            case "state/saved":
              result = manager.saved();
              break;
            case "state/ack": {
              const checkpoint = args.instanceId === manager.instanceId ? checkpoints.get(args.checkpointId) : void 0;
              if (checkpoint) {
                clearTimeout(checkpoint.timer);
                checkpoints.delete(args.checkpointId);
                if (args.ok === true) checkpoint.resolve();
                else checkpoint.reject(error("PERSISTENCE_FAILED", "\u767B\u5F55\u72B6\u6001\u4FDD\u5B58\u5931\u8D25\u3002"));
              }
              result = { acknowledged: !!checkpoint };
              break;
            }
            case "auth/begin":
              result = await manager.beginAuth(args.id);
              break;
            case "auth/check":
              result = await manager.checkAuth(args.id);
              break;
            case "disconnect":
              result = manager.disconnect(args.id);
              break;
            case "disconnect/prepare":
              result = manager.prepareDisconnect(args.id);
              break;
            case "disconnect/rollback":
              result = manager.rollbackDisconnect(args.id);
              break;
            case "auth/cancel":
              result = manager.cancelAuth(args.id);
              break;
            case "reply":
              result = await manager.reply(args);
              break;
            case "send/prepare":
              result = manager.prepareSend(args);
              break;
            case "reply/images/begin":
              result = manager.stageBegin(args);
              break;
            case "reply/images/chunk":
              result = manager.stageChunk(args);
              break;
            case "reply/images/clear": {
              manager.clearStaged(manager.stagedEntry(args));
              result = { cleared: true };
              break;
            }
            case "reject":
              result = manager.reject(args.requestId, args.code);
              break;
            default:
              throw error("METHOD_NOT_FOUND", "Node \u65B9\u6CD5\u4E0D\u5B58\u5728\u3002");
          }
          write({ jsonrpc: "2.0", id: request.id, result });
        } catch (err) {
          write({ jsonrpc: "2.0", id: request.id, error: { code: -32e3, message: err.code ? err.message : "Node \u8BF7\u6C42\u5931\u8D25\u3002", data: { code: err.code ?? "NODE_FAILED" } } });
        }
      }).on("close", () => {
        manager.close();
        process.exit(0);
      });
      process.on("SIGTERM", () => {
        manager.close();
        process.exit(0);
      });
    }
    module2.exports = { BotManager, serve };
    if (require.main === module2) serve();
  }
});

// src/worker-entry.cjs
require_worker().serve();
