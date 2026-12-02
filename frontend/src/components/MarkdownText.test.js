import React from "react";
import {render, screen, within} from "@testing-library/react";
import MarkdownText from "./MarkdownText";

const example = [
    "Sebuah toko e-commerce ingin menghitung total belanja dengan program C.",
    "",
    "### Ketentuan",
    "1. Gunakan array untuk harga dan jumlah beli.",
    "2. Proses 5 produk dengan indeks 0 sampai 4.",
    "3. Input untuk setiap produk:",
    "   - `harga_produk[i]`",
    "   - `jumlah_beli[i]`",
    "4. Hitung `subtotal[i] = harga_produk[i] * jumlah_beli[i]`.",
    "5. Buat fungsi untuk menghitung total belanja.",
    "6. Gunakan perulangan.",
    '7. Tampilkan "Bonus voucher" jika total minimal 500000.',
    "",
    "### Contoh Input",
    "```text",
    "harga_produk[0] = 100000",
    "jumlah_beli[0] = 1",
    "```",
    "",
    "### Contoh Output",
    "```text",
    "Total belanja = 500000",
    "Bonus voucher",
    "```",
].join("\n");

test("renders the case-study scenario, seven requirements, nested bullets and separate example blocks", () => {
    const {container} = render(<MarkdownText>{example}</MarkdownText>);
    expect(screen.getByRole("heading", {name: "Ketentuan"})).toBeInTheDocument();
    expect(screen.getByRole("heading", {name: "Contoh Input"})).toBeInTheDocument();
    expect(screen.getByRole("heading", {name: "Contoh Output"})).toBeInTheDocument();
    expect(container.querySelector("ol").children).toHaveLength(7);
    expect(within(container.querySelector("ol > li:nth-child(3)")).getAllByRole("listitem")).toHaveLength(2);
    expect(container.querySelectorAll("pre")).toHaveLength(2);
    expect(container.querySelector("pre code").textContent).toBe("harga_produk[0] = 100000\njumlah_beli[0] = 1");
    expect(container.querySelectorAll("pre code")[1].textContent).toBe("Total belanja = 500000\nBonus voucher");
});

test("keeps ordered-list numbering after paragraph breaks and renders ordinary text, bold, and code safely", () => {
    const {container} = render(<MarkdownText>{"**Catatan**\nTeks biasa\n\n5. Lanjutkan `total`.\n6. Selesai.\n\n<script>alert(1)</script>"}</MarkdownText>);
    expect(container.querySelector("strong")).toHaveTextContent("Catatan");
    expect(container.querySelector("br")).toBeInTheDocument();
    expect(container.querySelector("ol")).toHaveAttribute("start", "5");
    expect(container.querySelector("code")).toHaveTextContent("total");
    expect(container.querySelector("script")).not.toBeInTheDocument();
    expect(screen.getByText("<script>alert(1)</script>")).toBeInTheDocument();
});

test("preserves existing bullet lists and code block indentation", () => {
    const {container} = render(<MarkdownText>{"- Pertama\n- Kedua\n\n```c\nint main(void) {\n    return 0;\n}\n```"}</MarkdownText>);
    expect(container.querySelectorAll("ul li")).toHaveLength(2);
    expect(container.querySelector("pre code").textContent).toBe("int main(void) {\n    return 0;\n}");
});
