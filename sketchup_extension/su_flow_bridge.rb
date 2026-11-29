# frozen_string_literal: true

require 'sketchup.rb'
require 'extensions.rb'

module SuFlowBridge
  EXTENSION_ID = 'su_flow_bridge'
  EXTENSION_NAME = 'SketchUp Flow Render Bridge'
  EXTENSION_VERSION = '1.0.0'

  unless file_loaded?(__FILE__)
    loader = File.join(__dir__, EXTENSION_ID, 'main')
    extension = SketchupExtension.new(EXTENSION_NAME, loader)
    extension.description = 'Localhost NDJSON TCP bridge connecting SketchUp Desktop with Google Flow MCP Server for architectural and interior rendering.'
    extension.version = EXTENSION_VERSION
    extension.copyright = '2026 SketchUp Flow Render MCP'
    extension.creator = 'SketchUp Flow Render MCP'
    Sketchup.register_extension(extension, true)
    file_loaded(__FILE__)
  end
end
