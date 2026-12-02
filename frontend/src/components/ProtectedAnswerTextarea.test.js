import React, {useState} from "react";
import {fireEvent, render, screen} from "@testing-library/react";
import ProtectedAnswerTextarea from "./ProtectedAnswerTextarea";

function Answer({onBlocked = jest.fn(), onSaved = jest.fn(), initial = "Jawaban awal"}) {
    const [value, setValue] = useState(initial);
    return <ProtectedAnswerTextarea aria-label="Jawaban" value={value} onBlocked={onBlocked} onChange={(event) => {
        setValue(event.target.value);
        onSaved(event.target.value);
    }} />;
}

test.each(["copy", "cut", "paste", "drop", "contextmenu"])("blocks the native %s action", (type) => {
    const onBlocked = jest.fn();
    render(<Answer onBlocked={onBlocked} />);
    const event = new Event(type, {bubbles: true, cancelable: true});
    fireEvent(screen.getByRole("textbox"), event);
    expect(event.defaultPrevented).toBe(true);
    expect(onBlocked).toHaveBeenCalled();
    expect(screen.getByRole("textbox")).toHaveValue("Jawaban awal");
});

test.each(["insertFromPaste", "insertFromPasteAsQuotation", "insertFromDrop", "insertFromYank", "deleteByCut"])("rejects %s even when no paste event occurs", (inputType) => {
    const onSaved = jest.fn();
    render(<Answer onSaved={onSaved} />);
    fireEvent.input(screen.getByRole("textbox"), {target: {value: "Unwanted clipboard content"}, inputType});
    expect(screen.getByRole("textbox")).toHaveValue("Jawaban awal");
    expect(onSaved).not.toHaveBeenCalled();
});

test("cancels beforeinput and restores non-cancelable mobile edits", () => {
    render(<Answer />);
    const textarea = screen.getByRole("textbox");
    const cancelable = new InputEvent("beforeinput", {inputType: "insertFromPaste", bubbles: true, cancelable: true});
    fireEvent(textarea, cancelable);
    expect(cancelable.defaultPrevented).toBe(true);
    fireEvent(textarea, new InputEvent("beforeinput", {inputType: "insertFromPaste", bubbles: true, cancelable: false}));
    fireEvent.input(textarea, {target: {value: "Unexpected mobile paste"}});
    expect(textarea).toHaveValue("Jawaban awal");
});

test("allows mobile typing, composition, autocorrection, deletion, and undo/redo without guessing from text length", () => {
    const onSaved = jest.fn();
    render(<Answer onSaved={onSaved} initial="" />);
    const textarea = screen.getByRole("textbox");
    for (const inputType of ["insertText", "insertCompositionText", "insertFromComposition", "insertReplacementText", "deleteContentBackward", "historyUndo", "historyRedo"]) {
        const value = `Normal keyboard input ${inputType}`;
        fireEvent.input(textarea, {target: {value}, inputType});
        expect(textarea).toHaveValue(value);
        expect(onSaved).toHaveBeenLastCalledWith(value);
    }
    fireEvent.input(textarea, {target: {value: "Pasted"}, inputType: "insertFromPaste"});
    expect(textarea).toHaveValue("Normal keyboard input historyRedo");
});

test("uses restored or externally updated answers as the rollback value", () => {
    const {rerender} = render(<ProtectedAnswerTextarea aria-label="Jawaban" value="First answer" onChange={() => {}} />);
    rerender(<ProtectedAnswerTextarea aria-label="Jawaban" value="Restored saved answer" onChange={() => {}} />);
    fireEvent.input(screen.getByRole("textbox"), {target: {value: "Pasted"}, inputType: "insertFromPaste"});
    expect(screen.getByRole("textbox")).toHaveValue("Restored saved answer");
});
