"use client";
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect } from 'react';

export default function LegalDocumentEditor({content,onChange,readOnly=false}:{content:string;onChange:(html:string)=>void;readOnly?:boolean}) {
 const editor=useEditor({extensions:[StarterKit],content,editable:!readOnly,immediatelyRender:false,onUpdate:({editor})=>onChange(editor.getHTML())});
 useEffect(()=>{if(editor){editor.setEditable(!readOnly);}},[editor,readOnly]);
 if(!editor)return <p>Chargement de l’éditeur…</p>;
 const tools=[{label:'Gras',run:()=>editor.chain().focus().toggleBold().run()},{label:'Italique',run:()=>editor.chain().focus().toggleItalic().run()},{label:'Titre',run:()=>editor.chain().focus().toggleHeading({level:2}).run()},{label:'Sous-titre',run:()=>editor.chain().focus().toggleHeading({level:3}).run()},{label:'Paragraphe',run:()=>editor.chain().focus().setParagraph().run()},{label:'Puces',run:()=>editor.chain().focus().toggleBulletList().run()},{label:'Numéros',run:()=>editor.chain().focus().toggleOrderedList().run()},{label:'Annuler',run:()=>editor.chain().focus().undo().run()},{label:'Rétablir',run:()=>editor.chain().focus().redo().run()}];
 return <div className="rounded-xl border border-slate-200 bg-white">{!readOnly&&<div className="flex flex-wrap gap-1 border-b border-slate-200 p-2">{tools.map(t=><button key={t.label} type="button" onClick={t.run} className="rounded px-3 py-2 text-sm hover:bg-orange-50">{t.label}</button>)}</div>}<EditorContent editor={editor} className="p-4 text-sm leading-7 [&_.tiptap]:min-h-64 [&_.tiptap]:outline-none [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_li]:ml-6 [&_p]:mb-2"/></div>;
}
