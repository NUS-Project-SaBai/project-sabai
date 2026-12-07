import { act, fireEvent, render, screen } from "@testing-library/react";

// jsdom has no DragEvent; a MouseEvent carries `relatedTarget` the same way.
function dragLeave(target: Element, relatedTarget: Element) {
  act(() => {
    target.dispatchEvent(
      new MouseEvent("dragleave", { bubbles: true, relatedTarget }),
    );
  });
}
import FileDropzone from "@/components/patient-documents/FileDropzone";

describe("FileDropzone", () => {
  it("stays highlighted while a drag moves over its own text (regression)", () => {
    render(<FileDropzone onFiles={vi.fn()} disabled={false} />);
    const text = screen.getByText("Drop files here, or click to choose");
    const zone = text.closest("label")!;

    fireEvent.dragOver(zone);
    expect(zone).toHaveClass("border-primary");

    // Entering a child fires dragleave on the zone with the child as target.
    dragLeave(zone, text);
    expect(zone).toHaveClass("border-primary");

    dragLeave(zone, document.body);
    expect(zone).not.toHaveClass("border-primary");
  });
});
