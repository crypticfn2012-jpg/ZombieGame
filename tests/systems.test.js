import test from "node:test";
import assert from "node:assert/strict";
import {ProjectStore,starterProjects} from "../src/forge/projects.js";
test("starter projects contain valid scene objects",()=>{for(const p of starterProjects){assert.doesNotThrow(()=>ProjectStore.validate(p));assert.ok(p.objects.length>0)}});
test("blank project has a grounded editable floor",()=>{const p=ProjectStore.blank();ProjectStore.validate(p);assert.equal(p.objects[0].type,"box");assert.equal(p.objects[0].solid,true)});
test("project validation rejects unknown primitive types",()=>{const p=ProjectStore.blank();p.objects[0].type="untrusted-code";assert.throws(()=>ProjectStore.validate(p))});
test("project validation rejects non-finite transforms",()=>{const p=ProjectStore.blank();p.objects[0].position[0]=NaN;assert.throws(()=>ProjectStore.validate(p))});
test("project validation caps object count",()=>{const p=ProjectStore.blank();p.objects=Array.from({length:1501},()=>({}));assert.throws(()=>ProjectStore.validate(p))});
