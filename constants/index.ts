import { FaGithub, FaLinkedin } from 'react-icons/fa';
import { BsFileEarmarkPerson } from 'react-icons/bs';
import type { IconType } from 'react-icons';
import { LINKEDIN_URL } from "@/lib/contact";

export const socials: {
    name: string;
    url: string;
    key: string;
    icon: IconType;
}[] = [
    {
        name: 'GitHub',
        url: 'https://github.com/miit-daga',
        key: 'github',
        icon: FaGithub
    },
    {
        name: 'LinkedIn',
        url: LINKEDIN_URL,
        key: 'linkedin',
        icon: FaLinkedin 
    },
    {
        name: 'Resume',
        // The on-site resume page (app/resume); the Drive file is set in lib/resume.ts
        url: '/resume',
        key: 'resume',
        icon: BsFileEarmarkPerson
    },
]
