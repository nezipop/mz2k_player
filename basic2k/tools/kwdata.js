// kwdata.js -- MZ-1Z001's keyword codes (from basic2k/NOTES.md), for mkkw.js and blist.js
exports.ST = ['REM', 'DATA', 'DEF KEY(', null, 'READ', 'LIST', 'RUN', 'NEW', 'PRINT', 'LET', 'FOR', 'IF', 'THEN', 'GOTO', 'GOSUB', 'RETURN',
  'NEXT', 'STOP', 'END', null, 'ON', 'LOAD', 'SAVE', 'VERIFY', 'POKE', 'DIM', 'DEF FN', 'INPUT', 'RESTORE', 'CLR', 'MUSIC', 'TEMPO',
  'USR(', 'WOPEN', 'ROPEN', 'CLOSE', 'MON', 'LIMIT', 'CONT', 'GET', 'INP@', 'OUT@', 'CURSOR', 'SET', 'RESET', 'LINE', 'BLINE', 'CONSOLE',
  'GRAPH', 'POSITION', 'PATTERN', 'AUTO', null, 'IMAGE/P', 'COPY/P', 'PAGE/P', null, 'BOOT', 'KLIST', 'CHANGE', null, null, 'REW', 'FAST'];
// MZ-1Z002's statements on top (2K COLOR BASIC only): index = code - 80h after the 80h
exports.ST2 = { 0x3C: 'COLOR', 0x3D: 'CCOLOR', 0x64: 'BOX', 0x65: 'PAINT', 0x66: 'CIRCLE' };
exports.STN2 = 0x68;   // 2K COLOR BASIC's statement codes: 80h-E7h
exports.FN = { 0x83: '><', 0x84: '<>', 0x85: '=<', 0x86: '<=', 0x87: '=>', 0x88: '>=', 0x8A: '>', 0x8B: '<', 0x9E: 'TO', 0x9F: 'STEP',
  0xA0: 'LEFT$(', 0xA1: 'RIGHT$(', 0xA2: 'MID$(', 0xA3: 'LEN(', 0xA4: 'CHR$(', 0xA5: 'STR$(', 0xA6: 'ASC(', 0xA7: 'VAL(', 0xA8: 'PEEK(', 0xA9: 'TAB(',
  0xAA: 'SPACE$(', 0xAB: 'SIZE', 0xAF: 'STRING$(', 0xB0: 'POINT(', 0xB1: 'CHARACTER$(', 0xB2: 'CSR', 0xB3: 'POS',
  0xC0: 'RND(', 0xC1: 'SIN(', 0xC2: 'COS(', 0xC3: 'TAN(', 0xC4: 'ATN(', 0xC5: 'EXP(', 0xC6: 'INT(', 0xC7: 'LOG(', 0xC8: 'LN(', 0xC9: 'ABS(', 0xCA: 'SGN(', 0xCB: 'SQR(' };
