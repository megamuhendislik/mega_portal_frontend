import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { projectRoles, roleNames } from './board';
import './RolePicker.css';

// Ekip kaydı ve katılım onayı aynı 80 karakterlik rol alanını kullanır.
const roleLimit = 80;
const join = roles => roles.join(' · ');

export default function RolePicker({ name, label, initial = '' }) {
    const original = roleNames(initial);
    const [selected, setSelected] = useState(() => original.filter(role => projectRoles.includes(role)));
    const [custom, setCustom] = useState(() => join(original.filter(role => !projectRoles.includes(role))));
    const roles = [...new Set([...selected, ...roleNames(custom)])];
    const summary = join(roles);
    const unchanged = original.length === roles.length && original.every(role => roles.includes(role));
    const remaining = roleLimit - join(selected).length - (selected.length ? 3 : 0);
    const tooLong = role => !roles.includes(role) && join([...roles, role]).length > roleLimit;

    function toggle(role) {
        const next = roles.includes(role) ? roles.filter(value => value !== role) : [...roles, role];
        setSelected(next.filter(value => projectRoles.includes(value)));
        setCustom(join(next.filter(value => !projectRoles.includes(value))));
    }

    function editCustom(event) {
        const next = event.target.value;
        if (join([...selected, ...roleNames(next)]).length <= roleLimit) setCustom(next);
    }

    return <details className="pp-edit-group pp-role-picker">
        <summary>
            <span>{label}</span>
            <span className="pp-role-summary">{summary || 'Rol seç'}</span>
            <ChevronDown size={16} aria-hidden="true"/>
        </summary>
        <input type="hidden" name={name} value={unchanged ? initial : summary}/>
        <div className="pp-role-options" role="group" aria-label={label}>
            {projectRoles.map(role => <label key={role}>
                <input type="checkbox" checked={roles.includes(role)} disabled={tooLong(role)}
                    onChange={() => toggle(role)}/>
                {role}
            </label>)}
            <input className="pp-custom-role" type="text" aria-label="Özel rol" placeholder="Özel rol (isteğe bağlı)"
                value={custom} maxLength={Math.max(0, remaining)} onChange={editCustom}/>
            {projectRoles.some(tooLong) && <p role="status">
                Roller toplam {roleLimit} karakteri aşamaz. Başka bir rol eklemek için seçimi kısaltabilirsin.
            </p>}
        </div>
    </details>;
}
