class Calculator {
    /**
     * @param {HTMLElement} previousOperandElement - DOM element displaying previous equation / status
     * @param {HTMLElement} currentOperandElement - DOM element displaying active expression or result
     * @param {Function} onHistoryUpdate - Optional callback triggered when a new calculation is recorded
     */
    constructor(previousOperandElement, currentOperandElement, onHistoryUpdate = null) {
        this.previousOperandElement = previousOperandElement;
        this.currentOperandElement = currentOperandElement;
        this.onHistoryUpdate = onHistoryUpdate;
        this.history = [];
        this.angleMode = 'deg'; // 'deg' | 'rad'
        this.lastAnswer = null; // stores the most recent successful result
        this.memory = 0; // stores calculator memory value
        this.hasMemory = false;
        this.clear();
    }

    /* Resets calculator state to defaults.*/
    clear() {
        this.expression = '0';
        this.previousEquation = '';
        this.isError = false;
        this.overwrite = false;
    }

    setError(message) {
        this.isError = true;
        this.expression = message;
        this.previousEquation = '';
        this.overwrite = false;
    }

    getActiveNumber() {
        const match = this.expression.match(/([−-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/);
        if (!match) return null;

        const value = Number(match[0].replace('−', '-'));
        if (!Number.isFinite(value)) return null;

        return { match, value };
    }

    /* Deletes the most recent character or operator from the expression.*/
    delete() {
        if (this.isError) {
            this.clear();
            return;
        }

        if (this.overwrite) {
            this.expression = '0';
            this.overwrite = false;
            return;
        }

        if (this.expression === '0') return;

        // If expression ends with a spaced operator like " + " or " ^ ", remove all 3 characters
        if (/\s[+\-−×*÷/^%]\s$/.test(this.expression)) {
            this.expression = this.expression.slice(0, -3);
        } else if (this.expression.endsWith('√(')) {
            this.expression = this.expression.slice(0, -2);
        } else if (this.expression.length <= 1) {
            this.expression = '0';
        } else {
            this.expression = this.expression.slice(0, -1);
        }

        if (this.expression === '') {
            this.expression = '0';
        }
    }

    /**
     * Appends a digit or decimal point to the expression.
     * @param {string} number - The digit (0-9) or decimal point (.)
     */
    appendNumber(number) {
        if (this.isError) {
            this.clear();
        }

        if (this.overwrite) {
            this.expression = number === '.' ? '0.' : number.toString();
            this.overwrite = false;
            return;
        }

        // Decimal point validation
        if (number === '.') {
            const lastTokenMatch = this.expression.match(/([0-9.]+)$/);
            if (lastTokenMatch && lastTokenMatch[1].includes('.')) {
                return; // Already contains a decimal in active number
            }

            if (this.expression === '0' || this.expression === '') {
                this.expression = '0.';
                return;
            }
            if (/[\s(√]$/.test(this.expression)) {
                this.expression += '0.';
                return;
            }
        }

        // Prevent redundant leading zeroes (e.g. "00")
        if (this.expression === '0' && number !== '.') {
            this.expression = number.toString();
            return;
        }

        // If previous character was a closing parenthesis, insert implicit multiplication: )5 -> ) × 5
        if (/\)$/.test(this.expression)) {
            this.expression += ' × ' + number.toString();
            return;
        }

        this.expression += number.toString();
    }

    //Appends a square root function: √(
    appendSqrt() {
        if (this.isError) {
            this.clear();
        }

        if (this.overwrite) {
            this.expression = '√(';
            this.overwrite = false;
            return;
        }

        if (this.expression === '0') {
            this.expression = '√(';
            return;
        }

        // Implicit multiplication: if preceded by number or ')', insert ' × √('
        if (/[0-9.)]$/.test(this.expression)) {
            this.expression += ' × √(';
            return;
        }

        this.expression += '√(';
    }

    /**
     * Appends an opening or closing parenthesis.
     * @param {string} paren - Either '(' or ')'
     */
    appendParenthesis(paren) {
        if (this.isError) {
            this.clear();
        }

        if (paren === '(') {
            if (this.overwrite) {
                this.expression = '(';
                this.overwrite = false;
                return;
            }

            if (this.expression === '0') {
                this.expression = '(';
                return;
            }

            if (/[0-9.)]$/.test(this.expression)) {
                this.expression += ' × (';
                return;
            }

            this.expression += '(';
            return;
        }

        if (paren === ')') {
            if (this.isError) return;
            if (this.expression === '0') {
                this.setError('Unmatched closing parenthesis.');
                return;
            }

            // Count open and closed parentheses to prevent unmatched closing parentheses
            const openCount = (this.expression.match(/\(/g) || []).length;
            const closeCount = (this.expression.match(/\)/g) || []).length;

            if (closeCount >= openCount) {
                this.setError('Unmatched closing parenthesis.');
                return;
            }

            // Prevent closing immediately after an operator or open parenthesis
            if (/[\s(√]$/.test(this.expression)) {
                this.setError('Add a value before closing the parenthesis.');
                return;
            }

            this.expression += ')';
            this.overwrite = false;
        }
    }

    /**
     * Appends an arithmetic operator (+, −, ×, ÷, ^).
     * @param {string} operation - The chosen mathematical operator
     */
    chooseOperation(operation) {
        if (this.isError) {
            this.clear();
        }

        let opSymbol = operation;
        if (opSymbol === '*') opSymbol = '×';
        if (opSymbol === '/') opSymbol = '÷';
        if (opSymbol === '-') opSymbol = '−';

        if (this.overwrite) {
            this.overwrite = false;
        }

        // If expression ends with an operator, replace it (e.g. entered + then clicked ^)
        if (/\s[+\-−×*÷/^%]\s$/.test(this.expression)) {
            this.expression = this.expression.slice(0, -3) + ` ${opSymbol} `;
            return;
        }

        // Prevent binary operators immediately after '(' or '√(', allow unary minus
        if ((this.expression.endsWith('(') || this.expression.endsWith('√('))) {
            if (opSymbol === '−') {
                this.expression += '−';
            }
            return;
        }

        // Prevent operators at the very start or right after a standalone unary minus
        if (this.expression === '0' || this.expression === '' || this.expression === '−') {
            if (opSymbol === '−') {
                this.expression = '−';
                return;
            }
            return;
        }

        this.expression += ` ${opSymbol} `;
    }

    /**
     * Applies sin, cos, or tan to the current number.
     * Uses degrees or radians depending on this.angleMode.
     * @param {string} fn - 'sin' | 'cos' | 'tan'
     */
    applyTrig(fn) {
        if (this.isError) return;
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) {
            this.setError('Enter a valid number before using a trigonometric function.');
            return;
        }

        const { match, value: raw } = activeNumber;
        const angle = this.angleMode === 'deg' ? raw * (Math.PI / 180) : raw;

        let result;
        const label = this.angleMode === 'deg' ? `${fn}(${raw}°)` : `${fn}(${raw} rad)`;

        switch (fn) {
            case 'sin': result = Math.sin(angle); break;
            case 'cos': result = Math.cos(angle); break;
            case 'tan':
                if (Math.abs(Math.cos(angle)) < 1e-10) {
                    this.setError('Tangent is undefined for this angle.');
                    return;
                }
                result = Math.tan(angle);
                break;
            default:
                this.setError('Unsupported trigonometric function.');
                return;
        }

        if (!Number.isFinite(result)) {
            this.setError('The result is too large to calculate.');
            return;
        }

        result = this.roundAccurate(result);
        if (Math.abs(result) < 1e-10) result = 0;

        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + result.toString();
        this.previousEquation = `${label} =`;
        this.overwrite = true;
    }

    //Computes log base 10 of the current number.
    applyLog() {
        if (this.isError) return;
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) {
            this.setError('Enter a valid number before using logarithm.');
            return;
        }

        const { match, value: x } = activeNumber;

        if (x <= 0) {
            this.setError('Logarithm requires a positive number.');
            return;
        }

        const result = this.roundAccurate(Math.log10(x));
        if (!Number.isFinite(result)) {
            this.setError('The logarithm result is outside the supported range.');
            return;
        }
        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + result.toString();
        this.previousEquation = `log(${x}) =`;
        this.overwrite = true;
    }

    // Computes natural logarithm (base e) of the current number.
    applyLn() {
        if (this.isError) return;
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) {
            this.setError('Enter a valid number before using natural logarithm.');
            return;
        }

        const { match, value: x } = activeNumber;

        if (x <= 0) {
            this.setError('Natural logarithm requires a positive number.');
            return;
        }

        const result = this.roundAccurate(Math.log(x));
        if (!Number.isFinite(result)) {
            this.setError('The logarithm result is outside the supported range.');
            return;
        }
        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + result.toString();
        this.previousEquation = `ln(${x}) =`;
        this.overwrite = true;
    }

    // Computes square (x²) or cube (x³) of the current number.
    applyPower(exponent) {
        if (this.isError) return;
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) {
            this.setError('Enter a valid number before raising to a power.');
            return;
        }

        const { match, value: x } = activeNumber;
        const rawResult = Math.pow(x, exponent);
        if (!Number.isFinite(rawResult)) {
            this.setError('The result is too large to calculate.');
            return;
        }

        const result = this.roundAccurate(rawResult);
        const symbol = exponent === 2 ? '²' : exponent === 3 ? '³' : `^${exponent}`;
        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + result.toString();
        this.previousEquation = `${x}${symbol} =`;
        this.overwrite = true;
    }

    // Inserts Euler's constant e (≈ 2.718281828459045).
    appendEuler() {
        if (this.isError) {
            this.clear();
        }

        const eStr = Math.E.toString();

        if (this.overwrite) {
            this.expression = eStr;
            this.overwrite = false;
            return;
        }

        if (this.expression === '0') {
            this.expression = eStr;
            return;
        }

        // Implicit multiplication: if preceded by a number or closing paren, insert ' × e'
        if (/[0-9.)]$/.test(this.expression)) {
            this.expression += ' × ' + eStr;
            return;
        }

        this.expression += eStr;
    }

    //Toggles between degree and radian angle mode for trig functions.

    toggleAngleMode() {
        this.angleMode = this.angleMode === 'deg' ? 'rad' : 'deg';
    }

    //Inserts the mathematical constant π (Pi).

    appendPi() {
        if (this.isError) {
            this.clear();
        }

        const piStr = Math.PI.toString();

        if (this.overwrite) {
            this.expression = piStr;
            this.overwrite = false;
            return;
        }

        if (this.expression === '0') {
            this.expression = piStr;
            return;
        }

        // Implicit multiplication: if preceded by a number or closing paren, insert ' × π'
        if (/[0-9.)]$/.test(this.expression)) {
            this.expression += ' × ' + piStr;
            return;
        }

        this.expression += piStr;
    }

    // Inserts the last successful result (ANS) into the current expression.
    insertAns() {
        if (this.lastAnswer === null) return; // no answer yet — do nothing

        if (this.isError) this.clear();

        const ans = this.lastAnswer;

        if (this.overwrite || this.expression === '0') {
            this.expression = ans;
            this.overwrite = false;
            return;
        }

        // Implicit multiplication if preceded by a number or closing paren
        if (/[0-9.)]$/.test(this.expression)) {
            this.expression += ' × ' + ans;
            return;
        }

        this.expression += ans;
    }

    // Clears the stored memory value.
    memoryClear() {
        this.memory = 0;
        this.hasMemory = false;
    }

    // Recalls the stored memory value into the display/expression.
    memoryRecall() {
        if (this.isError) {
            this.clear();
        }

        const memStr = this.memory.toString();

        if (this.overwrite || this.expression === '0') {
            this.expression = memStr;
            this.overwrite = false;
            return;
        }

        // Implicit multiplication if preceded by a number or closing paren
        if (/[0-9.)]$/.test(this.expression)) {
            this.expression += ' × ' + memStr;
            return;
        }

        this.expression += memStr;
    }

    // Adds (+1) or subtracts (-1) the active number with stored memory.
    memoryUpdate(direction) {
        if (this.isError) return { ok: false, message: 'Enter a valid number first.' };
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) return { ok: false, message: 'Enter a valid number first.' };

        const rawValue = this.memory + direction * activeNumber.value;
        if (!Number.isFinite(rawValue)) {
            return { ok: false, message: 'Memory value is too large.' };
        }

        this.memory = this.roundAccurate(rawValue);
        this.hasMemory = true;
        return { ok: true, value: this.memory };
    }

    //Computes the factorial of the current numeric token (non-negative integers only).
    factorial() {
        if (this.isError) return;
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) {
            this.setError('Enter a valid number before using factorial.');
            return;
        }

        const { match, value: n } = activeNumber;

        if (!Number.isInteger(n) || n < 0) {
            this.setError('Factorial requires a non-negative whole number.');
            return;
        }

        if (n > 170) {
            this.setError('The factorial result is too large to calculate.');
            return;
        }

        let result = 1;
        for (let i = 2; i <= n; i++) {
            result *= i;
        }

        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + result.toString();
        this.previousEquation = `${n}! =`;
        this.overwrite = true;
    }

    //Computes the reciprocal (1/x) of the current numeric token.

    reciprocal() {
        if (this.isError) return;
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) {
            this.setError('Enter a valid number before using reciprocal.');
            return;
        }

        const { match, value: x } = activeNumber;

        if (x === 0) {
            this.setError('Cannot divide by zero.');
            return;
        }

        const reciprocalResult = 1 / x;
        if (!Number.isFinite(reciprocalResult)) {
            this.setError('The reciprocal result is too large to calculate.');
            return;
        }
        const result = this.roundAccurate(reciprocalResult);
        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + result.toString();
        this.previousEquation = `1/${x} =`;
        this.overwrite = true;
    }

    //Toggles the sign (positive/negative) of the active number token.

    toggleSign() {
        if (this.isError || this.expression === '0') return;

        const activeNumber = this.getActiveNumber();
        if (!activeNumber) return;

        const { match } = activeNumber;
        const isNegative = /^[-−]/.test(match[0]);
        const number = match[0].replace(/^[-−]/, '');
        const replacement = isNegative ? number : `-${number}`;
        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + replacement;
    }

    //Computes percentage of the active number token.
    percentage() {
        if (this.isError) return;
        const activeNumber = this.getActiveNumber();
        if (!activeNumber) {
            this.setError('Enter a valid number before using percentage.');
            return;
        }

        const { match, value: currentVal } = activeNumber;
        const percentVal = this.roundAccurate(currentVal / 100);
        if (!Number.isFinite(percentVal)) {
            this.setError('The percentage result is outside the supported range.');
            return;
        }
        const prefix = this.expression.slice(0, match.index);
        this.expression = prefix + percentVal.toString();
    }

    /**
     * Normalizes floating-point precision to eliminate JavaScript IEEE-754 rounding artifacts.
     * @param {number} num - Raw calculated number
     * @returns {number} Normalized number rounded to safe precision
     */
    roundAccurate(num) {
        if (!Number.isFinite(num)) {
            throw new Error('The result is too large to calculate.');
        }
        return parseFloat(Number(num).toPrecision(12));
    }

    isNumberToken(token) {
        return /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(token);
    }

    /**
     * Tokenizes an arithmetic expression with parentheses, powers, and roots.
     * @param {string} expr - Expression string
     * @returns {string[]} Array of token strings
     */
    tokenize(expr) {
        const tokens = [];
        let i = 0;
        const len = expr.length;
        const numberPattern = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;

        while (i < len) {
            const ch = expr[i];

            if (/\s/.test(ch)) {
                i++;
                continue;
            }

            const previousToken = tokens[tokens.length - 1];
            const previousIsOperand = this.isNumberToken(previousToken) || previousToken === ')';

            if (ch === '√') {
                if (previousIsOperand) tokens.push('×');
                tokens.push('√');
                i++;
                continue;
            }

            if (ch === '(' || ch === ')') {
                if (ch === '(' && previousIsOperand) tokens.push('×');
                tokens.push(ch);
                i++;
                continue;
            }

            if (['+', '−', '-', '×', '*', '÷', '/', '^', '%'].includes(ch)) {
                const isMinus = (ch === '-' || ch === '−');
                const isUnary = isMinus && (
                    previousToken === undefined || previousToken === '(' || previousToken === '√' ||
                    ['+', '−', '-', '×', '*', '÷', '/', '^', '%'].includes(previousToken)
                );

                if (isUnary) {
                    const nextCharacter = expr[i + 1];
                    if (nextCharacter === '(' || nextCharacter === '√') {
                        tokens.push('-1', '×');
                        i++;
                        continue;
                    }

                    const numberMatch = expr.slice(i + 1).match(numberPattern);
                    if (!numberMatch) {
                        throw new Error('Incomplete expression. Enter a number after the minus sign.');
                    }

                    const number = `-${numberMatch[0]}`;
                    if (!Number.isFinite(Number(number))) {
                        throw new Error('A number in this expression is too large.');
                    }
                    tokens.push(number);
                    i += numberMatch[0].length + 1;
                    continue;
                }

                const op = ch === '*' ? '×' : ch === '/' ? '÷' : ch === '-' ? '−' : ch;
                tokens.push(op);
                i++;
                continue;
            }

            if (/[0-9.]/.test(ch)) {
                const numberMatch = expr.slice(i).match(numberPattern);
                if (!numberMatch) {
                    throw new Error('Invalid number. Check the decimal point.');
                }
                const number = numberMatch[0];
                if (!Number.isFinite(Number(number))) {
                    throw new Error('A number in this expression is too large.');
                }
                if (previousToken === ')') tokens.push('×');
                tokens.push(number);
                i += number.length;
                continue;
            }

            throw new Error('Invalid character in expression.');
        }

        return tokens;
    }

    validateTokens(tokens) {
        if (tokens.length === 0) {
            throw new Error('Enter a mathematical expression.');
        }

        let depth = 0;
        let expectingOperand = true;

        for (const token of tokens) {
            if (this.isNumberToken(token)) {
                if (!expectingOperand) throw new Error('Invalid expression. Check the operators.');
                expectingOperand = false;
            } else if (token === '(') {
                if (!expectingOperand) throw new Error('Invalid expression. Check the operators.');
                depth++;
                expectingOperand = true;
            } else if (token === ')') {
                if (depth === 0) throw new Error('Unmatched closing parenthesis.');
                if (expectingOperand) throw new Error('Add a value inside the parentheses.');
                depth--;
                expectingOperand = false;
            } else if (token === '√') {
                if (!expectingOperand) throw new Error('Invalid expression. Check the operators.');
            } else if (['+', '−', '-', '×', '*', '÷', '/', '^', '%'].includes(token)) {
                if (expectingOperand) throw new Error('Incomplete expression. Add a value before the operator.');
                expectingOperand = true;
            } else {
                throw new Error('Invalid expression.');
            }
        }

        if (depth > 0) throw new Error('Unclosed parenthesis. Add a closing parenthesis.');
        if (expectingOperand) throw new Error('Incomplete expression. Add a value after the operator.');
    }

    /**
     * Operator precedence mapping.
     * ^ (power) has highest precedence (3)
     * ×, ÷, % have precedence (2)
     * +, − have precedence (1)
     */
    precedence(op) {
        if (op === '+' || op === '−' || op === '-') return 1;
        if (op === '×' || op === '*' || op === '÷' || op === '/' || op === '%') return 2;
        if (op === '^') return 3;
        return 0;
    }

    // Applies a binary arithmetic operator to two operands.

    applyBinary(op, b, a) {
        if (!Number.isFinite(a) || !Number.isFinite(b)) {
            throw new Error('Invalid expression. Check the operators and numbers.');
        }

        let result;
        switch (op) {
            case '+': result = a + b; break;
            case '-':
            case '−': result = a - b; break;
            case '×':
            case '*':
                result = a * b;
                break;
            case '÷':
            case '/':
                if (b === 0) throw new Error('Cannot divide by zero.');
                result = a / b;
                break;
            case '%':
                if (b === 0) throw new Error('Cannot divide by zero.');
                result = a % b;
                break;
            case '^':
                if (a < 0 && !Number.isInteger(b)) {
                    throw new Error('A negative base requires a whole-number exponent.');
                }
                if (a === 0 && b < 0) throw new Error('Cannot divide by zero.');
                result = Math.pow(a, b);
                break;
            default:
                throw new Error('Invalid mathematical operator.');
        }

        if (!Number.isFinite(result)) throw new Error('The result is too large to calculate.');
        return result;
    }

    /**
     * Evaluates an arithmetic expression using the Shunting-Yard Two-Stack algorithm.
     * @param {string} expr - Expression string
     * @returns {number} Evaluated result
     */
    evaluateExpression(expr) {
        const tokens = this.tokenize(expr);
        this.validateTokens(tokens);

        const values = [];
        const ops = [];

        for (let i = 0; i < tokens.length; i++) {
            const token = tokens[i];

            if (this.isNumberToken(token)) {
                values.push(Number(token));
            } else if (token === '√' || token === '(') {
                ops.push(token);
            } else if (token === ')') {
                while (ops.length > 0 && ops[ops.length - 1] !== '(' && ops[ops.length - 1] !== '√') {
                    const op = ops.pop();
                    const b = values.pop();
                    const a = values.pop();
                    values.push(this.applyBinary(op, b, a));
                }
                if (ops.length > 0 && ops[ops.length - 1] === '(') {
                    ops.pop(); // Pop '('
                }
                // Check if a square root was wrapped around this expression: e.g. √(9)
                if (ops.length > 0 && ops[ops.length - 1] === '√') {
                    ops.pop(); // Pop '√'
                    const v = values.pop();
                    if (v < 0) throw new Error('Square root requires a non-negative number.');
                    values.push(Math.sqrt(v));
                }
            } else if (['+', '−', '-', '×', '*', '÷', '/', '^', '%'].includes(token)) {
                while (ops.length > 0 && this.precedence(ops[ops.length - 1]) >= this.precedence(token)) {
                    const op = ops.pop();
                    if (op === '√') {
                        const v = values.pop();
                        if (v < 0) throw new Error('Square root requires a non-negative number.');
                        values.push(Math.sqrt(v));
                    } else {
                        const b = values.pop();
                        const a = values.pop();
                        values.push(this.applyBinary(op, b, a));
                    }
                }
                ops.push(token);
            }
        }

        while (ops.length > 0) {
            const op = ops.pop();
            if (op === '√') {
                const v = values.pop();
                if (v < 0) throw new Error('Square root requires a non-negative number.');
                values.push(Math.sqrt(v));
            } else {
                const b = values.pop();
                const a = values.pop();
                values.push(this.applyBinary(op, b, a));
            }
        }

        if (values.length !== 1 || !Number.isFinite(values[0])) {
            throw new Error('Invalid expression. Check the operators and numbers.');
        }
        return this.roundAccurate(values[0]);
    }

    //Computes the current expression, stores history, and updates display.
    compute() {
        if (this.isError) return;

        const cleanExpr = this.expression.trim();

        try {
            const result = this.evaluateExpression(cleanExpr);
            if (!Number.isFinite(result)) {
                throw new Error('The result is too large to calculate.');
            }

            this.previousEquation = `${cleanExpr} =`;
            this.recordHistory(cleanExpr, result.toString());
            this.lastAnswer = result.toString(); // save for ANS

            this.expression = result.toString();
            this.overwrite = true;
        } catch (error) {
            this.setError(error instanceof Error ? error.message : 'Unable to calculate this expression.');
        }
    }

    /**
     * Formats numbers for display with localized comma thousand separators.
     * @param {string|number} value - Value to format
     */
    formatForDisplay(value) {
        if (this.isError) return value;
        if (!value) return '0';

        return value.replace(/\b\d+(\.\d+)?\b/g, (match) => {
            const parts = match.split('.');
            const integerDigits = parseFloat(parts[0]);
            const decimalDigits = parts[1];

            let integerDisplay = isNaN(integerDigits) ? parts[0] : integerDigits.toLocaleString('en', { maximumFractionDigits: 0 });
            return decimalDigits != null ? `${integerDisplay}.${decimalDigits}` : integerDisplay;
        });
    }

    // Records a completed calculation into the history drawer.
    recordHistory(equation, result) {
        this.history.unshift({ equation, result });
        if (this.history.length > 25) {
            this.history.pop();
        }
        if (typeof this.onHistoryUpdate === 'function') {
            this.onHistoryUpdate(this.history);
        }
    }

    // Restores a previously calculated value from history.

    restoreValue(result) {
        this.clear();
        this.expression = result;
        this.overwrite = true;
        this.updateDisplay();
    }

    // Clears all recorded calculation history.

    clearHistory() {
        this.history = [];
        if (typeof this.onHistoryUpdate === 'function') {
            this.onHistoryUpdate(this.history);
        }
    }

    // Updates DOM display elements to mirror current state.

    updateDisplay() {
        if (this.isError) {
            this.currentOperandElement.innerText = this.expression;
            this.currentOperandElement.classList.add('error-state');
            this.previousOperandElement.innerText = '';
            return;
        }

        this.currentOperandElement.classList.remove('error-state');
        this.currentOperandElement.innerText = this.formatForDisplay(this.expression);
        this.previousOperandElement.innerText = this.previousEquation;
    }
}

//        DOM Initialization & Application Wiring

document.addEventListener('DOMContentLoaded', () => {
    const previousOperandElement = document.getElementById('previousOperand');
    const currentOperandElement = document.getElementById('currentOperand');
    const historyPanel = document.getElementById('historyPanel');
    const historyList = document.getElementById('historyList');
    const historyToggleBtn = document.getElementById('historyToggleBtn');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const themeIcon = document.getElementById('themeIcon');
    const copyResultBtn = document.getElementById('copyResultBtn');
    const copyFeedback = document.getElementById('copyFeedback');
    const memoryIndicator = document.getElementById('memoryIndicator');

    function updateMemoryIndicator() {
        memoryIndicator.hidden = !calculator.hasMemory;
        if (calculator.hasMemory) {
            memoryIndicator.title = `Memory: ${calculator.formatForDisplay(calculator.memory.toString())}`;
        } else {
            memoryIndicator.removeAttribute('title');
        }
    }

    // 1. Initialize Calculator Instance with History Callback
    const calculator = new Calculator(previousOperandElement, currentOperandElement, renderHistory);

    let copyFeedbackTimeout;

    function showCopyFeedback(message, isError = false) {
        copyFeedback.textContent = message;
        copyFeedback.classList.toggle('is-error', isError);
        copyFeedback.classList.add('is-visible');
        clearTimeout(copyFeedbackTimeout);
        copyFeedbackTimeout = setTimeout(() => {
            copyFeedback.classList.remove('is-visible');
        }, 1800);
    }

    copyResultBtn.addEventListener('click', async () => {
        const result = calculator.expression;
        if (!calculator.overwrite || calculator.isError || !result.trim() ||
            !Number.isFinite(Number(result))) {
            showCopyFeedback('Calculate a valid result first.', true);
            return;
        }

        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
            showCopyFeedback('Clipboard unavailable.', true);
            return;
        }

        try {
            await navigator.clipboard.writeText(result);
            showCopyFeedback('Copied!');
        } catch (error) {
            showCopyFeedback('Copy failed. Check clipboard permissions.', true);
        }
    });

    // 2. Render History List DOM
    function renderHistory(historyItems) {
        clearHistoryBtn.disabled = historyItems.length === 0;

        if (historyItems.length === 0) {
            historyList.innerHTML = `
                <li class="history-empty">
                    <svg class="history-empty-icon" viewBox="0 0 24 24" width="28" height="28" stroke="currentColor"
                        stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round"
                        aria-hidden="true">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    <p class="history-empty-title">No calculations yet</p>
                    <p class="history-empty-subtitle">Your calculation history will appear here.</p>
                </li>
            `;
            return;
        }

        historyList.innerHTML = '';
        historyItems.forEach(item => {
            const li = document.createElement('li');
            li.className = 'history-item';
            li.tabIndex = 0;
            li.setAttribute('role', 'button');
            li.setAttribute('aria-label', `${item.equation} equals ${item.result}. Click to restore.`);
            const equationSpan = document.createElement('span');
            equationSpan.className = 'history-equation';
            equationSpan.textContent = `${item.equation} =`;

            const resultSpan = document.createElement('span');
            resultSpan.className = 'history-result';
            resultSpan.textContent = calculator.formatForDisplay(item.result);

            li.appendChild(equationSpan);
            li.appendChild(resultSpan);

            // Clicking a history entry loads its result into the calculator
            li.addEventListener('click', () => {
                calculator.restoreValue(item.result);
                toggleHistoryDrawer(false);
            });

            // Keyboard accessibility
            li.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    calculator.restoreValue(item.result);
                    toggleHistoryDrawer(false);
                }
            });

            historyList.appendChild(li);
        });
    }

    // Toggle History Drawer
    function toggleHistoryDrawer(forceState = null) {
        const isOpen = forceState !== null ? forceState : !historyPanel.classList.contains('is-open');
        if (isOpen) {
            historyPanel.classList.add('is-open');
            historyPanel.setAttribute('aria-hidden', 'false');
        } else {
            historyPanel.classList.remove('is-open');
            historyPanel.setAttribute('aria-hidden', 'true');
        }
        historyToggleBtn.setAttribute('aria-expanded', String(isOpen));
    }

    historyToggleBtn.addEventListener('click', () => toggleHistoryDrawer());
    clearHistoryBtn.addEventListener('click', () => calculator.clearHistory());

    // Close drawer when clicking outside
    document.addEventListener('click', (e) => {
        if (!historyPanel.contains(e.target) && !historyToggleBtn.contains(e.target)) {
            toggleHistoryDrawer(false);
        }
    });

    // 3. Theme Toggle & LocalStorage Management
    function initTheme() {
        const savedTheme = localStorage.getItem('calculator_theme');
        if (savedTheme === 'light') {
            document.body.classList.add('light-theme');
            themeIcon.textContent = '🌙';
        } else {
            document.body.classList.remove('light-theme');
            themeIcon.textContent = '☀️';
        }
    }

    themeToggleBtn.addEventListener('click', () => {
        const isLight = document.body.classList.toggle('light-theme');
        if (isLight) {
            themeIcon.textContent = '🌙';
            localStorage.setItem('calculator_theme', 'light');
        } else {
            themeIcon.textContent = '☀️';
            localStorage.setItem('calculator_theme', 'dark');
        }
    });

    initTheme();

    // 4. Keypad Button Event Listeners
    const numberButtons = document.querySelectorAll('[data-number]');
    numberButtons.forEach(button => {
        button.addEventListener('click', () => {
            calculator.appendNumber(button.getAttribute('data-number'));
            calculator.updateDisplay();
        });
    });

    const operationButtons = document.querySelectorAll('[data-operation]');
    operationButtons.forEach(button => {
        button.addEventListener('click', () => {
            calculator.chooseOperation(button.getAttribute('data-operation'));
            calculator.updateDisplay();
        });
    });

    function triggerClearAnimation() {
        const displayEl = currentOperandElement.closest('.display');
        if (!displayEl) return;
        displayEl.classList.add('is-clearing');
        displayEl.addEventListener(
            'animationend',
            () => displayEl.classList.remove('is-clearing'),
            { once: true }
        );
    }

    const actionButtons = document.querySelectorAll('[data-action]');
    actionButtons.forEach(button => {
        button.addEventListener('click', () => {
            const action = button.getAttribute('data-action');
            switch (action) {
                case 'clear':
                    calculator.clear();
                    triggerClearAnimation();
                    break;
                case 'delete':
                    calculator.delete();
                    break;
                case 'decimal':
                    calculator.appendNumber('.');
                    break;
                case 'sqrt':
                    calculator.appendSqrt();
                    break;
                case 'pi':
                    calculator.appendPi();
                    break;
                case 'factorial':
                    calculator.factorial();
                    break;
                case 'reciprocal':
                    calculator.reciprocal();
                    break;
                case 'sin':
                case 'cos':
                case 'tan':
                    calculator.applyTrig(action);
                    break;
                case 'log':
                    calculator.applyLog();
                    break;
                case 'ln':
                    calculator.applyLn();
                    break;
                case 'euler':
                    calculator.appendEuler();
                    break;
                case 'square':
                    calculator.applyPower(2);
                    break;
                case 'cube':
                    calculator.applyPower(3);
                    break;
                case 'toggle-angle':
                    calculator.toggleAngleMode();
                    document.getElementById('angleModeBtn').textContent =
                        calculator.angleMode === 'deg' ? 'DEG' : 'RAD';
                    break;
                case 'paren-open':
                    calculator.appendParenthesis('(');
                    break;
                case 'paren-close':
                    calculator.appendParenthesis(')');
                    break;
                case 'toggle-sign':
                    calculator.toggleSign();
                    break;
                case 'percent':
                    calculator.percentage();
                    break;
                case 'equals':
                    calculator.compute();
                    break;
                case 'ans':
                    calculator.insertAns();
                    break;
                case 'memory-clear':
                    calculator.memoryClear();
                    updateMemoryIndicator();
                    showCopyFeedback('Memory cleared');
                    break;
                case 'memory-recall':
                    calculator.memoryRecall();
                    showCopyFeedback(`M: ${calculator.formatForDisplay(calculator.memory.toString())}`);
                    break;
                case 'memory-add': {
                    const result = calculator.memoryUpdate(1);
                    if (result.ok) {
                        updateMemoryIndicator();
                        showCopyFeedback(`M: ${calculator.formatForDisplay(result.value.toString())}`);
                    } else {
                        showCopyFeedback(result.message, true);
                    }
                    break;
                }
                case 'memory-subtract': {
                    const result = calculator.memoryUpdate(-1);
                    if (result.ok) {
                        updateMemoryIndicator();
                        showCopyFeedback(`M: ${calculator.formatForDisplay(result.value.toString())}`);
                    } else {
                        showCopyFeedback(result.message, true);
                    }
                    break;
                }
            }
            calculator.updateDisplay();
        });
    });

    // 5. Keyboard Navigation & Tactile Feedback
    function triggerButtonFeedback(button) {
        if (!button) return;
        button.classList.add('is-pressed');
        setTimeout(() => {
            button.classList.remove('is-pressed');
        }, 120);
    }

    window.addEventListener('keydown', (event) => {
        const { key } = event;
        const target = event.target;

        if (event.ctrlKey || event.metaKey || event.altKey ||
            (target instanceof HTMLElement &&
                (target.isContentEditable || target.matches('input, textarea, select')))) {
            return;
        }

        if (key === 'Enter' && target instanceof HTMLElement &&
            target.closest('button, [role="button"]')) {
            return;
        }

        // Prevent browser conflicts on calculator keys
        if (['/', '*', '-', '+', 'Enter', '=', 'Backspace', 'Escape', 'Delete', '%', '(', ')', '^', '!'].includes(key)) {
            event.preventDefault();
        }

        // Close history drawer on Escape
        if (key === 'Escape' && historyPanel.classList.contains('is-open')) {
            toggleHistoryDrawer(false);
        }

        // Power (^)
        if (key === '^') {
            calculator.chooseOperation('^');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-operation="^"]'));
            return;
        }

        // Square root (r or R or s)
        if (key.toLowerCase() === 'r') {
            calculator.appendSqrt();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="sqrt"]'));
            return;
        }

        // Pi (p)
        if (key.toLowerCase() === 'p') {
            calculator.appendPi();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="pi"]'));
            return;
        }

        // Factorial (!)
        if (key === '!') {
            calculator.factorial();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="factorial"]'));
            return;
        }

        // Reciprocal (i)
        if (key.toLowerCase() === 'i') {
            calculator.reciprocal();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="reciprocal"]'));
            return;
        }

        // Trig functions: s=sin, c=cos, t=tan
        if (key.toLowerCase() === 's') {
            calculator.applyTrig('sin');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="sin"]'));
            return;
        }

        if (key.toLowerCase() === 'c') {
            calculator.applyTrig('cos');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="cos"]'));
            return;
        }

        if (key.toLowerCase() === 't') {
            calculator.applyTrig('tan');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="tan"]'));
            return;
        }

        // Log (l)
        if (key.toLowerCase() === 'l') {
            calculator.applyLog();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="log"]'));
            return;
        }

        // Parentheses ( and )
        if (key === '(') {
            calculator.appendParenthesis('(');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="paren-open"]'));
            return;
        }

        if (key === ')') {
            calculator.appendParenthesis(')');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="paren-close"]'));
            return;
        }

        // Digits 0-9
        if (/^[0-9]$/.test(key)) {
            calculator.appendNumber(key);
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector(`[data-number="${key}"]`));
            return;
        }

        // Decimal point
        if (key === '.' || key === ',') {
            calculator.appendNumber('.');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="decimal"]'));
            return;
        }

        // Percentage (%)
        if (key === '%') {
            calculator.percentage();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="percent"]'));
            return;
        }

        // Operators
        if (key === '+') {
            calculator.chooseOperation('+');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-operation="+"]'));
            return;
        }

        if (key === '-') {
            calculator.chooseOperation('-');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-operation="-"]'));
            return;
        }

        if (key === '*' || key.toLowerCase() === 'x') {
            calculator.chooseOperation('×');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-operation="×"]'));
            return;
        }

        if (key === '/') {
            calculator.chooseOperation('÷');
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-operation="÷"]'));
            return;
        }

        // Equals (Enter or =)
        if (key === 'Enter' || key === '=') {
            calculator.compute();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="equals"]'));
            return;
        }

        // Delete (Backspace)
        if (key === 'Backspace') {
            calculator.delete();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="delete"]'));
            return;
        }

        // Clear (Escape or Delete)
        if (key === 'Escape' || key === 'Delete') {
            calculator.clear();
            triggerClearAnimation();
            calculator.updateDisplay();
            triggerButtonFeedback(document.querySelector('[data-action="clear"]'));
            return;
        }
    });

    // 6. Touch tooltips — tap a tooltip-wrap to show its tooltip; tap elsewhere to dismiss
    const tooltipWraps = document.querySelectorAll('.tooltip-wrap');
    tooltipWraps.forEach(wrap => {
        wrap.addEventListener('touchstart', (e) => {
            const isVisible = wrap.classList.contains('tooltip-visible');
            // Dismiss any open tooltip first
            tooltipWraps.forEach(w => w.classList.remove('tooltip-visible'));
            // If it wasn't already open, show it briefly then auto-dismiss
            if (!isVisible) {
                wrap.classList.add('tooltip-visible');
                setTimeout(() => wrap.classList.remove('tooltip-visible'), 2000);
            }
            // Let the touchstart fall through so the button still fires
        }, { passive: true });
    });

    // Dismiss tooltips when tapping anywhere outside a tooltip-wrap
    document.addEventListener('touchstart', (e) => {
        if (!e.target.closest('.tooltip-wrap')) {
            tooltipWraps.forEach(w => w.classList.remove('tooltip-visible'));
        }
    }, { passive: true });

    // Initial display render
    calculator.updateDisplay();
});
