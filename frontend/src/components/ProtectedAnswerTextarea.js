import React, {useEffect, useLayoutEffect, useRef} from "react";

const isClipboardInput = (event) => {
    const type = event.inputType || "";
    return type.startsWith("insertFromPaste")
        || ["insertFromDrop", "insertFromYank", "deleteByCut"].includes(type)
        || !!event.dataTransfer;
};

const ProtectedAnswerTextarea = ({value = "", onChange, onBlocked, ...props}) => {
    const textareaRef = useRef(null);
    const acceptedValue = useRef(String(value));
    const callbacks = useRef({onChange, onBlocked});
    const pendingBlockedInput = useRef(false);

    useLayoutEffect(() => {
        acceptedValue.current = String(value);
        callbacks.current = {onChange, onBlocked};
    }, [value, onChange, onBlocked]);

    useEffect(() => {
        const textarea = textareaRef.current;
        const notify = () => callbacks.current.onBlocked?.("Copy, cut, paste, dan drop teks tidak diizinkan di jawaban case study.");
        const block = (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
            notify();
        };
        const beforeInput = (event) => {
            pendingBlockedInput.current = false;
            if (!isClipboardInput(event)) return;
            pendingBlockedInput.current = !event.cancelable;
            block(event);
        };
        const input = (event) => {
            const blocked = pendingBlockedInput.current || isClipboardInput(event);
            pendingBlockedInput.current = false;
            if (!blocked) return;
            // Some mobile input events cannot be cancelled, so restore the accepted answer.
            textarea.value = acceptedValue.current;
            block(event);
        };
        const clipboardEvents = ["copy", "cut", "paste", "drop", "contextmenu", "dragstart"];
        clipboardEvents.forEach((name) => textarea.addEventListener(name, block, true));
        textarea.addEventListener("beforeinput", beforeInput, true);
        textarea.addEventListener("input", input, true);
        return () => {
            clipboardEvents.forEach((name) => textarea.removeEventListener(name, block, true));
            textarea.removeEventListener("beforeinput", beforeInput, true);
            textarea.removeEventListener("input", input, true);
        };
    }, []);

    return <textarea {...props} ref={textareaRef} value={value} onChange={(event) => {
        acceptedValue.current = event.target.value;
        callbacks.current.onChange?.(event);
    }} />;
};

export default ProtectedAnswerTextarea;
