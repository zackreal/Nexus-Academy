import type { CSSProperties } from 'react';
import { classCode, clock, days, slotTime } from '@/lib/format';
import type { ClassSection, Meeting } from '@/types';

const PIXELS_PER_MINUTE = 0.92;

interface Block {
    section: ClassSection;
    meeting: Meeting;
    lane: number;
    lanes: number;
}

interface WeekProps {
    classes: ClassSection[];
    /** Baris ketiga di setiap blok, misalnya nama ruang atau dosen. */
    detail: (section: ClassSection, meeting: Meeting) => string;
    onOpen: (section: ClassSection) => void;
}

/** Jadwal mingguan. Jam dan hari Sabtu melebar hanya bila ada kelas yang memakainya. */
export function Week({ classes, detail, onOpen }: WeekProps) {
    const meetings = classes.flatMap((section) => section.meetings.map((meeting) => ({ section, meeting })));
    const from = Math.min(420, ...meetings.map(({ meeting }) => meeting.starts_at));
    const until = Math.max(1080, ...meetings.map(({ meeting }) => meeting.ends_at));
    const shown = meetings.some(({ meeting }) => meeting.day === 6) ? days : days.slice(0, 5);
    const hours = Array.from(
        { length: Math.floor(until / 60) - Math.ceil(from / 60) + 1 },
        (_, index) => (Math.ceil(from / 60) + index) * 60,
    );
    const daily = shown.map((_, index) => arrange(meetings.filter(({ meeting }) => meeting.day === index + 1)));
    const lanes = Math.max(1, ...daily.flat().map((block) => block.lanes));
    const columns = { gridTemplateColumns: `52px repeat(${shown.length}, minmax(0, 1fr))` };
    const lines = {
        '--jam': `${60 * PIXELS_PER_MINUTE}px`,
        '--off': `${(hours[0] - from) * PIXELS_PER_MINUTE}px`,
    } as CSSProperties;

    return (
        <div className="minggu-g">
            <div
                className="minggu"
                style={
                    {
                        '--h': `${(until - from) * PIXELS_PER_MINUTE}px`,
                        minWidth: 52 + shown.length * 60 * lanes,
                    } as CSSProperties
                }
            >
                <div className="mg-k" style={columns}>
                    <span />
                    {shown.map((day) => (
                        <span key={day}>{day}</span>
                    ))}
                </div>
                <div className="mg-b" style={columns}>
                    <div className="mg-jam" aria-hidden="true">
                        {hours.map((hour) => (
                            <span key={hour} style={{ top: (hour - from) * PIXELS_PER_MINUTE }}>
                                {clock(hour)}
                            </span>
                        ))}
                    </div>
                    {shown.map((day, index) => (
                        <div key={day} className="mg-h" style={lines}>
                            {daily[index].map((block) => (
                                <BlockButton
                                    key={block.meeting.id}
                                    block={block}
                                    from={from}
                                    detail={detail(block.section, block.meeting)}
                                    onOpen={onOpen}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

interface BlockButtonProps {
    block: Block;
    from: number;
    detail: string;
    onOpen: WeekProps['onOpen'];
}

function BlockButton({ block: { section, meeting, lane, lanes }, from, detail, onOpen }: BlockButtonProps) {
    const height = (meeting.ends_at - meeting.starts_at) * PIXELS_PER_MINUTE;
    const label = `${section.course.name}, kelas ${section.section}, ${slotTime(meeting)}, ${detail}`;
    const classes = ['blok', `mk${section.course_id % 4}`];
    if (height < 84) classes.push('pendek');
    if (lanes > 2) classes.push('sempit');
    if (section.status === 'draf') classes.push('draf');

    return (
        <button
            type="button"
            className={classes.join(' ')}
            style={{
                top: (meeting.starts_at - from) * PIXELS_PER_MINUTE,
                height: height - 2,
                left: `calc(${(lane / lanes) * 100}% + 1px)`,
                width: `calc(${100 / lanes}% - 3px)`,
            }}
            aria-label={section.status === 'draf' ? `${label}, masih draf` : label}
            title={label}
            onClick={() => onOpen(section)}
        >
            <b>
                <span className="hanya-d">{lanes > 1 ? classCode(section) : section.course.name}</span>
                <span className="hanya-hp">{section.course.code}</span>
            </b>
            <span className="wkt">
                {clock(meeting.starts_at)}–{clock(meeting.ends_at)}
            </span>
            <span>{detail}</span>
        </button>
    );
}

/** Kelas yang bertumpuk waktunya dibagi ke beberapa lajur. */
function arrange(items: Pick<Block, 'section' | 'meeting'>[]): Block[] {
    const sorted = [...items].sort((a, b) => a.meeting.starts_at - b.meeting.starts_at || a.meeting.id - b.meeting.id);
    const blocks: Block[] = [];
    let group: Block[] = [];
    let ends: number[] = [];

    for (const item of sorted) {
        if (ends.length > 0 && ends.every((end) => end <= item.meeting.starts_at)) {
            group = [];
            ends = [];
        }

        const free = ends.findIndex((end) => end <= item.meeting.starts_at);
        const lane = free < 0 ? ends.length : free;
        ends[lane] = item.meeting.ends_at;

        const block = { ...item, lane, lanes: 1 };
        group.push(block);
        blocks.push(block);
        for (const member of group) member.lanes = ends.length;
    }

    return blocks;
}
