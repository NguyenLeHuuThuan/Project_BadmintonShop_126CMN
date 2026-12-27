import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export const normalizeLocation = value => value.toLocaleLowerCase("vi").normalize("NFD")
    .replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();

export default function LocationSelect({ inputProps, value, options, onSelect, placeholder, disabled }) {
    const input = useRef(null);
    const activeOption = useRef(null);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState(null);
    const [active, setActive] = useState(-1);
    const listId = inputProps.id + "-options";
    const keyword = normalizeLocation(query ?? "");
    const matches = options.filter(option => normalizeLocation(option.name).includes(keyword));
    const current = open ? matches[active] : undefined;

    useEffect(() => {
        activeOption.current?.scrollIntoView({ block: "nearest" });
    }, [current]);

    function close() {
        setOpen(false);
        setQuery(null);
        setActive(-1);
    }

    function select(option) {
        onSelect(option);
        close();
    }

    function keyDown(event) {
        if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            close();
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            setActive(index => event.key === "ArrowDown" ? Math.min(index + 1, matches.length - 1)
                : index <= 0 ? matches.length - 1 : index - 1);
        } else if (event.key === "Enter" && open) {
            event.preventDefault();
            if (current) select(current);
        }
    }

    return <div className="relative">
        <div className="relative">
            <input {...inputProps} ref={input} type="text" role="combobox" autoComplete="off" aria-autocomplete="list"
                value={query ?? value} placeholder={placeholder} disabled={disabled} aria-expanded={open}
                aria-controls={open ? listId : undefined} aria-activedescendant={current ? listId + "-" + current.code : undefined}
                onFocus={event => { setOpen(true); event.target.select(); }} onClick={() => setOpen(true)} onBlur={close}
                onChange={event => { setOpen(true); setQuery(event.target.value); setActive(0); }} onKeyDown={keyDown}
                className={inputProps.className + " pr-9 disabled:bg-slate-50"} />
            <button type="button" tabIndex={-1} disabled={disabled} aria-label="Mở danh sách" aria-expanded={open}
                onMouseDown={event => event.preventDefault()}
                onClick={() => { if (open) close(); else { input.current.focus(); setOpen(true); } }}
                className="absolute inset-y-0 right-0 grid w-9 place-items-center text-gray-500 disabled:opacity-50">
                <ChevronDown className="size-4" aria-hidden="true" />
            </button>
        </div>
        {open && <ul id={listId} role="listbox" aria-label={placeholder}
            className="absolute z-10 mt-1 max-h-44 w-full overflow-auto rounded-xl border border-gray-200 bg-white p-1 text-sm shadow-md">
            {matches.length === 0 && <li role="presentation" className="p-2 text-gray-500">Không tìm thấy kết quả.</li>}
            {matches.map((option, index) => <li key={option.code} id={listId + "-" + option.code} role="option"
                aria-selected={option.name === value} ref={index === active ? activeOption : null}
                onMouseDown={event => event.preventDefault()} onClick={() => select(option)}
                className={"cursor-pointer rounded-lg px-2.5 py-2 hover:bg-rose-50 " + (index === active ? "bg-rose-50" : "")}>
                {option.name}
            </li>)}
        </ul>}
    </div>;
}
