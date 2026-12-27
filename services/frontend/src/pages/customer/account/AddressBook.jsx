import { useState } from "react";
import { MapPin, Plus } from "lucide-react";
import { addressApi } from "../../../api/Customer/accountApi";
import { AccountDialog, EmptyState, Field, LoadState, PanelHeading, primaryButton, secondaryButton } from "../../../components/common/Customer/AccountUI";
import { useAccountAction, useAccountQuery } from "./useAccountData";

const fields = [
    ["recipient_name", "Tên người nhận", 100, "name"], ["phone", "Số điện thoại", 20, "tel"],
    ["province", "Tỉnh / Thành phố", 100, "address-level1"], ["district", "Quận / Huyện", 100, "address-level2"],
    ["ward", "Phường / Xã", 100, "address-level3"], ["street", "Địa chỉ chi tiết", 255, "street-address"],
];
const listAddresses = (_, signal) => addressApi.list(signal);

function AddressForm({ address, close, saved, notify }) {
    const [draft, setDraft] = useState({
        ...Object.fromEntries(fields.map(([key]) => [key, address?.[key] ?? ""])),
        is_default: Boolean(address?.is_default),
    });
    const { run, busy, errors, failure } = useAccountAction(notify);
    return <AccountDialog title={address ? "Chỉnh sửa địa chỉ" : "Thêm địa chỉ mới"} onClose={close} busy={busy}>
        <form onSubmit={event => { event.preventDefault(); run(() => addressApi.save(address?.id, draft), saved); }}>
            <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
                {fields.map(([key, label, limit, autocomplete]) => <Field key={key} label={label} error={errors[key]}
                    value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })}
                    autoComplete={autocomplete} maxLength={limit} type={key === "phone" ? "tel" : "text"} required />)}
            </fieldset>
            <label className="my-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={draft.is_default} disabled={busy || Boolean(address?.is_default)}
                    onChange={event => setDraft({ ...draft, is_default: event.target.checked })} className="accent-red-600" />
                Đặt làm địa chỉ mặc định
            </label>
            {failure && <p role="alert" className="mb-3 text-sm text-red-700">{failure}</p>}
            <div className="flex flex-wrap justify-end gap-2">
                <button type="button" className={secondaryButton} disabled={busy} onClick={close}>Hủy</button>
                <button type="submit" className={primaryButton} disabled={busy}>{busy ? "Đang lưu…" : "Lưu địa chỉ"}</button>
            </div>
        </form>
    </AccountDialog>;
}

export default function AddressBook({ notify }) {
    const { data, error, reload, replace } = useAccountQuery(listAddresses);
    const { busy, failure, run } = useAccountAction(notify);
    const [modal, setModal] = useState(null);
    function saved({ data }) {
        replace(data); setModal(null);
    }
    return <>
        <PanelHeading title="Sổ địa chỉ" action={<button type="button" disabled={!data || busy} className={primaryButton} onClick={() => setModal({})}>
            <Plus className="size-4" /> Thêm địa chỉ mới
        </button>} />
        {!data ? <LoadState error={error} retry={reload} /> : data.length === 0
            ? <EmptyState icon={MapPin} title="Chưa có địa chỉ giao hàng">Thêm địa chỉ để lưu thông tin người nhận cho lần mua tiếp theo.</EmptyState>
            : <div className="space-y-3">{data.map(address => <article key={address.id} className="rounded-xl border border-gray-200 p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                    <h3 className="break-words font-semibold">{address.recipient_name}</h3>
                    {Boolean(address.is_default) && <span className="rounded-full bg-rose-50 px-2 py-1 text-xs font-semibold text-red-700">Mặc định</span>}
                </div>
                <p className="text-sm text-gray-600">{address.phone}</p>
                <p className="mt-1 break-words text-sm">{[address.street, address.ward, address.district, address.province].join(", ")}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={busy} className={secondaryButton} onClick={() => setModal({ address })}>Chỉnh sửa</button>
                    {!address.is_default && <button type="button" disabled={busy} className={secondaryButton}
                        onClick={() => run(() => addressApi.makeDefault(address.id), saved)}>Đặt làm mặc định</button>}
                    <button type="button" disabled={busy} className="rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                        onClick={() => setModal({ remove: address })}>Xóa</button>
                </div>
            </article>)}</div>}
        {modal && (modal.remove ? <AccountDialog title="Xóa địa chỉ?" busy={busy} onClose={() => setModal(null)}>
            <p className="mb-4 break-words text-sm text-gray-600">Xóa địa chỉ của {modal.remove.recipient_name} tại {modal.remove.street}?</p>
            {failure && <p role="alert" className="mb-3 text-sm text-red-700">{failure}</p>}
            <div className="flex justify-end gap-2">
                <button type="button" className={secondaryButton} onClick={() => setModal(null)} disabled={busy}>Giữ lại</button>
                <button type="button" className={primaryButton} disabled={busy} onClick={() => run(() => addressApi.remove(modal.remove.id), saved)}>Xóa địa chỉ</button>
            </div>
        </AccountDialog> : <AddressForm address={modal.address} close={() => setModal(null)} saved={saved} notify={notify} />)}
    </>;
}
